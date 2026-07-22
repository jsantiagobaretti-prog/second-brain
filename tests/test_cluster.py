def test_cluster_requires_minimum_notes(client):
    client.post("/notes", json={"text": "only one note"})

    response = client.post("/cluster")

    assert response.status_code == 400


def test_cluster_groups_distinct_topics_together(client):
    tech_notes = [
        "Refactored the FastAPI backend to use dependency injection",
        "Debugged a race condition in the async task queue",
        "Wrote unit tests for the new authentication middleware",
    ]
    cooking_notes = [
        "Made a rich tomato sauce with fresh basil and garlic",
        "Tried a new recipe for sourdough bread this weekend",
        "Roasted vegetables with olive oil and rosemary for dinner",
    ]
    for text in tech_notes + cooking_notes:
        client.post("/notes", json={"text": text})

    response = client.post("/cluster")

    assert response.status_code == 200
    body = response.json()
    assert body["k"] >= 2

    text_to_cluster = {
        note["text"]: note["cluster_id"] for group in body["clusters"] for note in group["notes"]
    }
    tech_clusters = {text_to_cluster[t] for t in tech_notes}
    cooking_clusters = {text_to_cluster[t] for t in cooking_notes}

    assert len(tech_clusters) == 1
    assert len(cooking_clusters) == 1
    assert tech_clusters != cooking_clusters


def test_cluster_persists_cluster_ids_on_notes(client):
    notes = [
        "The cat sat on the windowsill watching birds",
        "Dogs love playing fetch in the park",
        "My kitten knocked a plant off the shelf",
    ]
    for text in notes:
        client.post("/notes", json={"text": text})

    client.post("/cluster")
    listed = client.get("/notes").json()

    assert all(note["cluster_id"] is not None for note in listed)
