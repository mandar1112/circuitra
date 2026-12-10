"""Smoke tests for the initial API foundation."""

from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_root_endpoint_returns_service_info() -> None:
    response = client.get("/")

    assert response.status_code == 200
    body = response.json()
    assert body["service"] == "Circuitra Backend"
    assert body["status"] == "running"
    assert body["health"] == "/api/health"


def test_health_endpoint_reports_api_process_status() -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "Circuitra Backend"
    assert body["version"] == "0.1.0"
    assert body["environment"] == "development"


def test_openapi_document_is_available() -> None:
    response = client.get("/openapi.json")

    assert response.status_code == 200
    schema = response.json()
    assert schema["info"]["title"] == "Circuitra Backend"
    assert "/api/health" in schema["paths"]
