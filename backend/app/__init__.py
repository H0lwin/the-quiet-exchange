import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from .db import close_db, get_db, init_db
from .routes import api

BACKEND_ROOT = Path(__file__).resolve().parents[1]
DEV_CORS = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080"
INSECURE_SECRETS = {
    "",
    "development-only-change-me",
    "replace-with-a-long-random-value",
    "change-me",
    "secret",
}
PRODUCTION_ENVIRONMENTS = {"production", "prod"}


def _as_bool(value: object, default: bool) -> bool:
    text = str(value).strip().lower()
    if text in {"1", "true", "yes", "on"}:
        return True
    if text in {"0", "false", "no", "off"}:
        return False
    return default


def create_app(test_config=None):
    # Always load backend/.env, no matter which directory `python run.py` was
    # started from. Loading the environment relative to the current directory
    # used to change SECRET_KEY between restarts, which silently invalidated
    # every existing login token.
    load_dotenv(BACKEND_ROOT / ".env")

    environment = str(os.getenv("APP_ENV", os.getenv("FLASK_ENV", "development")))
    if test_config and "APP_ENV" in test_config:
        environment = str(test_config["APP_ENV"])
    is_production = environment.strip().lower() in PRODUCTION_ENVIRONMENTS

    app = Flask(__name__, instance_relative_config=True)

    # Resolve a relative DATABASE_PATH against the backend directory as well,
    # so every launch works against the same SQLite file.
    database_path = Path(os.getenv("DATABASE_PATH", "instance/quiet_exchange.db"))
    if not database_path.is_absolute():
        database_path = BACKEND_ROOT / database_path

    app.config.from_mapping(
        APP_ENV=environment,
        IS_PRODUCTION=is_production,
        SECRET_KEY=os.getenv("SECRET_KEY", "development-only-change-me"),
        DATABASE_PATH=str(database_path),
        TOKEN_MAX_AGE_HOURS=float(os.getenv("TOKEN_MAX_AGE_HOURS", "24")),
        CORS_ORIGINS=os.getenv("CORS_ORIGINS", "" if is_production else DEV_CORS),
        SEED_DEMO_DATA=os.getenv("SEED_DEMO_DATA", ""),
        ADMIN_USERNAME=os.getenv("ADMIN_USERNAME", "admin"),
        ADMIN_PASSWORD=os.getenv("ADMIN_PASSWORD", ""),
        MAX_CONTENT_LENGTH=int(os.getenv("MAX_CONTENT_LENGTH", str(2 * 1024 * 1024))),
    )
    if test_config:
        app.config.update(test_config)

    # Recompute derived values so tests and overrides stay consistent.
    app.config["IS_PRODUCTION"] = str(app.config.get("APP_ENV", "development")).strip().lower() in PRODUCTION_ENVIRONMENTS
    app.config["DEMO_DATA"] = _as_bool(app.config.get("SEED_DEMO_DATA", ""), not app.config["IS_PRODUCTION"])

    if app.config["IS_PRODUCTION"]:
        secret = str(app.config.get("SECRET_KEY", ""))
        if secret.strip().lower() in INSECURE_SECRETS or len(secret) < 32:
            raise RuntimeError(
                "SECRET_KEY must be a random value of at least 32 characters in production. "
                'Generate one with: python -c "import secrets; print(secrets.token_urlsafe(48))"'
            )
        if not app.config.get("DEMO_DATA") and not app.config.get("ADMIN_PASSWORD"):
            # init_db() only needs this when the database has no administrator yet,
            # but failing early gives a much clearer deployment error.
            runtime_db = Path(str(app.config["DATABASE_PATH"]))
            if not runtime_db.exists():
                raise RuntimeError(
                    "ADMIN_USERNAME and ADMIN_PASSWORD are required to bootstrap a fresh production database."
                )

    origins = [item.strip() for item in str(app.config.get("CORS_ORIGINS", "")).split(",") if item.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}}, supports_credentials=False)

    # Honour X-Forwarded-* only when the deployment explicitly enables it.
    if _as_bool(os.getenv("TRUST_PROXY", "0"), False):
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    app.teardown_appcontext(close_db)
    with app.app_context():
        init_db()
    app.register_blueprint(api, url_prefix="/api")

    @app.after_request
    def security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        if app.config["IS_PRODUCTION"]:
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        return response

    @app.get("/health")
    def health():
        try:
            get_db().execute("SELECT 1").fetchone()
        except Exception:  # noqa: BLE001 - health check must never raise
            return {"status": "error", "database": "unavailable"}, 503
        return {"status": "ok"}

    @app.get("/")
    def index():
        return {"service": "quiet-exchange-api", "status": "ok", "health": "/health", "api": "/api/listings"}

    return app
