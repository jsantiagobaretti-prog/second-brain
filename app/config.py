import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_DB_PATH = BASE_DIR / "data" / "second_brain.db"

EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"
EMBEDDING_DIM = 384


def get_db_path() -> str:
    """Reads the env var at call time (not import time) so tests can override it per-run."""
    return os.environ.get("SECOND_BRAIN_DB_PATH", str(DEFAULT_DB_PATH))
