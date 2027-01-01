from fastapi.testclient import TestClient

from recruitment_platform.main import app


def test_health_reaches_database() -> None:
    response = TestClient(app).get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
