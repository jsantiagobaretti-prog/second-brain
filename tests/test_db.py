import numpy as np

from app import db


def test_insert_and_get_note(tmp_path):
    conn = db.get_connection(str(tmp_path / "t.db"))
    embedding = np.array([0.1, 0.2, 0.3], dtype=np.float32)

    row = db.insert_note(conn, "hello world", embedding)

    assert row["text"] == "hello world"
    assert row["cluster_id"] is None
    assert row["created_at"]

    fetched = db.get_note(conn, row["id"])
    assert fetched["id"] == row["id"]
    np.testing.assert_array_almost_equal(db.row_embedding(fetched), embedding)


def test_embedding_roundtrip_preserves_values(tmp_path):
    conn = db.get_connection(str(tmp_path / "t.db"))
    embedding = np.random.rand(384).astype(np.float32)

    row = db.insert_note(conn, "some note", embedding)
    restored = db.row_embedding(row)

    assert restored.dtype == np.float32
    np.testing.assert_array_equal(restored, embedding)


def test_get_all_notes_returns_insertion_order(tmp_path):
    conn = db.get_connection(str(tmp_path / "t.db"))
    vec = np.zeros(3, dtype=np.float32)
    db.insert_note(conn, "first", vec)
    db.insert_note(conn, "second", vec)
    db.insert_note(conn, "third", vec)

    rows = db.get_all_notes(conn)

    assert [r["text"] for r in rows] == ["first", "second", "third"]


def test_set_cluster_ids(tmp_path):
    conn = db.get_connection(str(tmp_path / "t.db"))
    vec = np.zeros(3, dtype=np.float32)
    a = db.insert_note(conn, "a", vec)
    b = db.insert_note(conn, "b", vec)

    db.set_cluster_ids(conn, {a["id"]: 0, b["id"]: 1})

    rows = {r["id"]: r for r in db.get_all_notes(conn)}
    assert rows[a["id"]]["cluster_id"] == 0
    assert rows[b["id"]]["cluster_id"] == 1
