from functools import wraps
from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash
from models import Admin, User

TOKEN_SALT = "lifelink-admin-auth"
USER_TOKEN_SALT = "lifelink-user-auth"
TOKEN_MAX_AGE_SECONDS = 8 * 3600
USER_TOKEN_MAX_AGE_SECONDS = 24 * 3600


def hash_password(password: str) -> str:
    return generate_password_hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    return check_password_hash(password_hash, password)


def create_admin_token(admin: Admin) -> str:
    serializer = URLSafeTimedSerializer(current_app.config["SECRET_KEY"])
    return serializer.dumps(
        {"admin_id": admin.admin_id, "username": admin.username, "role": admin.role},
        salt=TOKEN_SALT,
    )


def decode_admin_token(token: str) -> dict | None:
    serializer = URLSafeTimedSerializer(current_app.config["SECRET_KEY"])
    try:
        return serializer.loads(token, salt=TOKEN_SALT, max_age=TOKEN_MAX_AGE_SECONDS)
    except (BadSignature, SignatureExpired):
        return None


def create_user_token(user: User) -> str:
    serializer = URLSafeTimedSerializer(current_app.config["SECRET_KEY"])
    return serializer.dumps(
        {"user_id": user.user_id, "email": user.email, "role": user.role},
        salt=USER_TOKEN_SALT,
    )


def decode_user_token(token: str) -> dict | None:
    serializer = URLSafeTimedSerializer(current_app.config["SECRET_KEY"])
    try:
        return serializer.loads(token, salt=USER_TOKEN_SALT, max_age=USER_TOKEN_MAX_AGE_SECONDS)
    except (BadSignature, SignatureExpired):
        return None


def get_authenticated_user() -> User | None:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header.split(" ", 1)[1].strip()
    payload = decode_user_token(token)
    if not payload:
        return None
    user = User.query.filter_by(user_id=payload.get("user_id"), is_active=True).first()
    return user


def require_auth(roles: tuple[str, ...] | None = None):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            auth_header = request.headers.get("Authorization", "")
            if not auth_header.startswith("Bearer "):
                return jsonify({"error": "Authentication required."}), 401

            token = auth_header.split(" ", 1)[1].strip()
            user_payload = decode_user_token(token)
            if user_payload:
                user = User.query.filter_by(user_id=user_payload.get("user_id"), is_active=True).first()
                if not user:
                    return jsonify({"error": "User account not found or inactive."}), 401
                if roles and user.role not in roles:
                    return jsonify({"error": "Insufficient role permissions."}), 403
                g.current_user = user
                return fn(*args, **kwargs)

            # Also allow legacy admin token for admin-scoped routes
            admin_payload = decode_admin_token(token)
            if admin_payload and (not roles or "admin" in roles):
                admin = Admin.query.filter_by(admin_id=admin_payload.get("admin_id")).first()
                if admin:
                    g.current_admin = admin
                    g.current_user = None
                    return fn(*args, **kwargs)

            return jsonify({"error": "Invalid or expired session token."}), 401

        return wrapper

    return decorator


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Authentication required."}), 401

        token = auth_header.split(" ", 1)[1].strip()
        payload = decode_admin_token(token)
        if payload:
            admin = Admin.query.filter_by(admin_id=payload.get("admin_id")).first()
            if not admin or admin.role not in ("admin", "superadmin"):
                return jsonify({"error": "Insufficient permissions."}), 403
            g.current_admin = admin
            return fn(*args, **kwargs)

        # Also support unified user admin account
        user_payload = decode_user_token(token)
        if user_payload and user_payload.get("role") == "admin":
            user = User.query.filter_by(user_id=user_payload.get("user_id"), is_active=True).first()
            if user:
                admin = Admin.query.first()
                g.current_admin = admin or type("AdminProxy", (), {"username": user.email, "role": "admin"})()
                g.current_user = user
                return fn(*args, **kwargs)

        return jsonify({"error": "Invalid or expired admin token."}), 401

    return wrapper
