import base64


def _basic_auth_header(username: str, password: str) -> dict[str, str]:
    token = base64.b64encode(f"{username}:{password}".encode()).decode()
    return {"Authorization": f"Basic {token}"}


def test_no_auth_required_by_default(client):
    response = client.get("/notes")

    assert response.status_code == 200


def test_rejects_missing_credentials_when_configured(client, monkeypatch):
    monkeypatch.setenv("SECOND_BRAIN_USERNAME", "alice")
    monkeypatch.setenv("SECOND_BRAIN_PASSWORD", "s3cret")

    response = client.get("/notes")

    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Basic"


def test_rejects_wrong_credentials_when_configured(client, monkeypatch):
    monkeypatch.setenv("SECOND_BRAIN_USERNAME", "alice")
    monkeypatch.setenv("SECOND_BRAIN_PASSWORD", "s3cret")

    response = client.get("/notes", headers=_basic_auth_header("alice", "wrong"))

    assert response.status_code == 401


def test_accepts_correct_credentials_when_configured(client, monkeypatch):
    monkeypatch.setenv("SECOND_BRAIN_USERNAME", "alice")
    monkeypatch.setenv("SECOND_BRAIN_PASSWORD", "s3cret")

    response = client.get("/notes", headers=_basic_auth_header("alice", "s3cret"))

    assert response.status_code == 200


def test_health_check_is_never_protected(client, monkeypatch):
    monkeypatch.setenv("SECOND_BRAIN_USERNAME", "alice")
    monkeypatch.setenv("SECOND_BRAIN_PASSWORD", "s3cret")

    response = client.get("/health")

    assert response.status_code == 200
