import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def build_database_uri() -> str:
    """Use explicit DATABASE_URL (PostgreSQL/MySQL/Supabase), or MYSQL_* if configured, else SQLite demo fallback."""
    explicit_url = os.getenv("DATABASE_URL", "").strip()
    if explicit_url:
        # Render / Heroku / some Supabase URLs use postgres:// which SQLAlchemy 2.x rejects
        if explicit_url.startswith("postgres://"):
            explicit_url = explicit_url.replace("postgres://", "postgresql://", 1)
        return explicit_url

    mysql_host = os.getenv("MYSQL_HOST", "").strip()
    mysql_db = os.getenv("MYSQL_DATABASE", "").strip()
    mysql_user = os.getenv("MYSQL_USER", "").strip()
    if mysql_host and mysql_db and mysql_user and os.getenv("USE_MYSQL", "false").lower() == "true":
        mysql_password = os.getenv("MYSQL_PASSWORD", "")
        mysql_port = os.getenv("MYSQL_PORT", "3306")
        return f"mysql+pymysql://{mysql_user}:{mysql_password}@{mysql_host}:{mysql_port}/{mysql_db}"

    sqlite_path = BASE_DIR / "lifelink_demo.db"
    return f"sqlite:///{sqlite_path.as_posix()}"


def parse_cors_origins() -> list[str] | str:
    raw = os.getenv("CORS_ORIGINS", "*").strip()
    if not raw or raw == "*":
        return "*"
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "lifelink-dev-secret-key-change-me")
    DEBUG = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    SQLALCHEMY_DATABASE_URI = build_database_uri()
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {"pool_pre_ping": True}
    CORS_ORIGINS = parse_cors_origins()
    DATA_SOURCE_MODE = os.getenv("DATA_SOURCE_MODE", "sample")
    ERAKTKOSH_AUTHORIZED = os.getenv("ERAKTKOSH_AUTHORIZED", "false").lower() == "true"
    ERAKTKOSH_API_KEY = os.getenv("ERAKTKOSH_API_KEY", "")
    AUTHORIZED_DONOR_NETWORK_ENABLED = os.getenv("AUTHORIZED_DONOR_NETWORK_ENABLED", "true").lower() == "true"
    DONOR_CHAIN_GROUP_SIZE = int(os.getenv("DONOR_CHAIN_GROUP_SIZE", "2"))
    DONOR_CHAIN_TIMEOUT_SECONDS = int(os.getenv("DONOR_CHAIN_TIMEOUT_SECONDS", "120"))
    DEFAULT_ADMIN_USERNAME = os.getenv("DEFAULT_ADMIN_USERNAME", "admin")
    DEFAULT_ADMIN_PASSWORD = os.getenv("DEFAULT_ADMIN_PASSWORD", "LifeLink@Admin2026")
