import os
from pathlib import Path

from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

from .db import close_db, init_db
from .routes import api

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def create_app(test_config=None):
    # Always load backend/.env, no matter which directory `python run.py` was
    # started from. Loading the environment relative to the current directory
    # used to change SECRET_KEY between restarts, which silently invalidated
    # every existing login token.
    load_dotenv(BACKEND_ROOT / ".env")
    app = Flask(__name__, instance_relative_config=True)

    # Resolve a relative DATABASE_PATH against the backend directory as well,
    # so every launch works against the same SQLite file.
    database_path = Path(os.getenv("DATABASE_PATH", "instance/quiet_exchange.db"))
    if not database_path.is_absolute():
        database_path = BACKEND_ROOT / database_path

    app.config.from_mapping(
        SECRET_KEY=os.getenv("SECRET_KEY", "development-only-change-me"),
        DATABASE_PATH=str(database_path),
        TOKEN_MAX_AGE_HOURS=float(os.getenv("TOKEN_MAX_AGE_HOURS", "24")),
        CORS_ORIGINS=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080,http://127.0.0.1:8080"),
    )
    if test_config:
        app.config.update(test_config)

    Path(app.instance_path).mkdir(parents=True, exist_ok=True)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"].split(",")}}, supports_credentials=False)
    app.teardown_appcontext(close_db)
    with app.app_context():
        init_db()
    app.register_blueprint(api, url_prefix="/api")

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.get("/")
    def index():
        return {"service": "quiet-exchange-api", "status": "ok", "health": "/health", "api": "/api/listings"}

    return app
