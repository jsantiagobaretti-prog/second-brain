import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "data" / "second_brain.db"

EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"
EMBEDDING_DIM = 384

DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


def get_db_path() -> str:
    """Reads the env var at call time (not import time) so tests can override it per-run."""
    return os.environ.get("SECOND_BRAIN_DB_PATH", str(DEFAULT_DB_PATH))


def get_cors_origins() -> list[str]:
    """Comma-separated SECOND_BRAIN_CORS_ORIGINS env var overrides the default
    dev-server origins, e.g. when running the frontend with --host or on a
    non-default port."""
    raw = os.environ.get("SECOND_BRAIN_CORS_ORIGINS")
    if not raw:
        return DEFAULT_CORS_ORIGINS
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def get_basic_auth_credentials() -> tuple[str, str] | None:
    """SECOND_BRAIN_USERNAME + SECOND_BRAIN_PASSWORD gate every API request
    behind HTTP Basic Auth when both are set. Unset (the local-dev default)
    means no auth is required at all, so running the app locally is unchanged."""
    username = os.environ.get("SECOND_BRAIN_USERNAME")
    password = os.environ.get("SECOND_BRAIN_PASSWORD")
    if username and password:
        return username, password
    return None
