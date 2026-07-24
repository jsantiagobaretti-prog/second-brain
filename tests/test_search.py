def test_search_with_no_notes_returns_empty_results(client):
    response = client.get("/search", params={"q": "anything"})

    assert response.status_code == 200
    assert response.json()["results"] == []


def test_search_finds_semantically_related_note_without_keyword_overlap(client):
    client.post("/notes", json={"text": "I went hiking in the mountains this weekend"})
    client.post("/notes", json={"text": "The quarterly earnings report exceeded expectations"})
    client.post("/notes", json={"text": "My favorite pasta recipe uses fresh basil"})

    response = client.get("/search", params={"q": "outdoor trails and nature exploration"})

    assert response.status_code == 200
    results = response.json()["results"]
    assert results[0]["text"] == "I went hiking in the mountains this weekend"


def test_search_respects_top_k(client):
    for i in range(5):
        client.post("/notes", json={"text": f"note number {i} about cooking"})

    response = client.get("/search", params={"q": "cooking", "top_k": 2})

    assert response.status_code == 200
    assert len(response.json()["results"]) == 2


def test_search_results_are_sorted_by_score_descending(client):
    client.post("/notes", json={"text": "The weather today is sunny and warm"})
    client.post("/notes", json={"text": "Quantum computing relies on superposition"})
    client.post("/notes", json={"text": "It is a sunny warm day outside"})

    response = client.get("/search", params={"q": "sunny warm weather"})

    scores = [r["score"] for r in response.json()["results"]]
    assert scores == sorted(scores, reverse=True)


def test_search_results_include_cluster_id(client):
    notes = [
        "Refactored the FastAPI backend to use dependency injection",
        "Debugged a race condition in the async task queue",
        "Made a rich tomato sauce with fresh basil and garlic",
    ]
    for text in notes:
        client.post("/notes", json={"text": text})
    client.post("/cluster")

    response = client.get("/search", params={"q": "backend code", "top_k": 3})

    results = response.json()["results"]
    assert all("cluster_id" in r and r["cluster_id"] is not None for r in results)
