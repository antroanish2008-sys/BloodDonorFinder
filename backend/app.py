import logging
import os
from flask import Flask, jsonify
from flask_cors import CORS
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

    CORS(app, resources={r"/api/*": {"origins": "*"}})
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


if __name__ == "__main__":
    application = create_app()
    port = int(os.getenv("PORT", "5000"))
    application.run(host="0.0.0.0", port=port, debug=True)
