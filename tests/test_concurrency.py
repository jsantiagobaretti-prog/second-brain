from concurrent.futures import ThreadPoolExecutor


def test_concurrent_requests_dont_hit_sqlite_thread_error(client):
    """Regression test: FastAPI can run a sync dependency's yield-setup and the
    endpoint body on different threadpool threads for the same request. Without
    check_same_thread=False on the sqlite3 connection (see app/db.py), this
    surfaces under real concurrency as sqlite3.ProgrammingError, even though
    single-request tests via TestClient don't trigger it reliably."""
    for text in ["note one", "note two", "note three"]:
        client.post("/notes", json={"text": text})

    def hit_every_endpoint(_: int) -> list[int]:
        return [
            client.get("/notes").status_code,
            client.get("/graph").status_code,
            client.get("/search", params={"q": "note"}).status_code,
        ]

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(hit_every_endpoint, range(20)))

    for statuses in results:
        assert statuses == [200, 200, 200]
