def test_graph_empty_when_no_notes(client):
    response = client.get("/graph")

    assert response.status_code == 200
    body = response.json()
    assert body == {"nodes": [], "edges": [], "k": 0, "silhouette_score": None}


def test_graph_returns_nodes_without_clustering_below_minimum(client):
    client.post("/notes", json={"text": "only one note"})

    response = client.get("/graph")

    assert response.status_code == 200
    body = response.json()
    assert len(body["nodes"]) == 1
    assert body["nodes"][0]["cluster_id"] is None
    assert body["k"] == 0


def test_graph_connects_similar_notes_and_assigns_clusters(client):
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

    response = client.get("/graph")

    assert response.status_code == 200
    body = response.json()
    assert len(body["nodes"]) == 6
    assert body["k"] >= 2
    assert all(n["cluster_id"] is not None for n in body["nodes"])
    assert len(body["edges"]) > 0

    text_to_cluster = {n["text"]: n["cluster_id"] for n in body["nodes"]}
    assert len({text_to_cluster[t] for t in tech_notes}) == 1
    assert len({text_to_cluster[t] for t in cooking_notes}) == 1


def test_graph_cluster_assignment_matches_cluster_endpoint(client):
    notes = [
        "The cat sat on the windowsill watching birds",
        "Dogs love playing fetch in the park",
        "My kitten knocked a plant off the shelf",
    ]
    for text in notes:
        client.post("/notes", json={"text": text})

    graph_body = client.get("/graph").json()
    cluster_body = client.post("/cluster").json()

    graph_assignment = {n["id"]: n["cluster_id"] for n in graph_body["nodes"]}
    cluster_assignment = {
        note["id"]: note["cluster_id"]
        for group in cluster_body["clusters"]
        for note in group["notes"]
    }
    assert graph_assignment == cluster_assignment
