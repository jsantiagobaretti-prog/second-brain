def test_ingest_note_returns_stored_note(client):
    response = client.post("/notes", json={"text": "Remember to water the plants"})

    assert response.status_code == 201
    body = response.json()
    assert body["text"] == "Remember to water the plants"
    assert body["id"] == 1
    assert body["cluster_id"] is None
    assert body["created_at"]


def test_ingest_rejects_empty_text(client):
    response = client.post("/notes", json={"text": ""})

    assert response.status_code == 422


def test_ingest_rejects_whitespace_only_text(client):
    response = client.post("/notes", json={"text": "   \n\t  "})

    assert response.status_code == 422


def test_ingest_strips_surrounding_whitespace(client):
    response = client.post("/notes", json={"text": "  padded note  \n"})

    assert response.status_code == 201
    assert response.json()["text"] == "padded note"


def test_list_notes_returns_all_ingested_notes(client):
    client.post("/notes", json={"text": "note one"})
    client.post("/notes", json={"text": "note two"})

    response = client.get("/notes")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 2
    assert [n["text"] for n in body] == ["note one", "note two"]


def test_ingested_note_is_persisted_with_an_embedding(client):
    from app import db

    client.post("/notes", json={"text": "persisted note"})

    conn = db.get_connection()
    try:
        rows = db.get_all_notes(conn)
        assert len(rows) == 1
        embedding = db.row_embedding(rows[0])
        assert embedding.shape == (384,)
    finally:
        conn.close()
