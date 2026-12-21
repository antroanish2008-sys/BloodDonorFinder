import logging
import os
import sys
from pathlib import Path
from flask import Flask, jsonify
from flask_cors import CORS

# Ensure backend directory is on sys.path whether started from repo root or backend/
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import Config
from models import db, ensure_schema_columns
from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.portal import portal_bp
from routes.public import public_bp
from seed import seed_database


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    CORS(app, resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", "*")}})
    db.init_app(app)

    app.register_blueprint(public_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(portal_bp)

    @app.get("/")
    def index():
        return jsonify(
            {
                "name": "LifeLink 3D — Smart Blood Donor & Emergency Medical City API",
                "health": "/api/health",
            }
        )

    with app.app_context():
        db.create_all()
        ensure_schema_columns()
        if not app.config.get("SKIP_AUTO_SEED"):
            seed_database()

    return app


# Module-level WSGI app for Gunicorn (e.g. `gunicorn app:app`).
# Avoid touching the default DB during pytest collection.
if "pytest" not in sys.modules:
    app = create_app()


if __name__ == "__main__":
    application = app if "app" in globals() else create_app()
    port = int(os.getenv("PORT", "5000"))
    application.run(host="0.0.0.0", port=port, debug=Config.DEBUG)
