import sqlite3
from pathlib import Path
from datetime import datetime, timezone

import numpy as np

from app.config import get_db_path

SCHEMA = """
CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    embedding BLOB NOT NULL,
    created_at TEXT NOT NULL,
    cluster_id INTEGER
);
"""


def get_connection(db_path: str | None = None) -> sqlite3.Connection:
    path = db_path or get_db_path()
    if path != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    # check_same_thread=False: FastAPI can run a sync dependency's yield-setup
    # and the endpoint body on different threadpool threads for the same
    # request, which trips sqlite3's default same-thread check even though
    # each request still gets its own dedicated connection (closed in the
    # get_db dependency's finally block, never shared across requests).
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute(SCHEMA)
    return conn


def insert_note(conn: sqlite3.Connection, text: str, embedding: np.ndarray) -> sqlite3.Row:
    created_at = datetime.now(timezone.utc).isoformat()
    cur = conn.execute(
        "INSERT INTO notes (text, embedding, created_at) VALUES (?, ?, ?)",
        (text, embedding.astype(np.float32).tobytes(), created_at),
    )
    conn.commit()
    return get_note(conn, cur.lastrowid)


def get_note(conn: sqlite3.Connection, note_id: int) -> sqlite3.Row | None:
    return conn.execute("SELECT * FROM notes WHERE id = ?", (note_id,)).fetchone()


def get_all_notes(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute("SELECT * FROM notes ORDER BY id").fetchall()


def row_embedding(row: sqlite3.Row) -> np.ndarray:
    return np.frombuffer(row["embedding"], dtype=np.float32)


def set_cluster_ids(conn: sqlite3.Connection, id_to_cluster: dict[int, int]) -> None:
    conn.executemany(
        "UPDATE notes SET cluster_id = ? WHERE id = ?",
        [(cluster_id, note_id) for note_id, cluster_id in id_to_cluster.items()],
    )
    conn.commit()
