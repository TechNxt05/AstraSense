from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["database"]["connected"] is True
    assert "artifacts" in data


def test_dashboard_summary_endpoint() -> None:
    response = client.get("/api/v1/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert data["metrics"]["total_modules"] == 6
    assert len(data["modules"]) == 6
    assert data["modules"][0]["status"] == "Experimental"


def test_spacecraft_dataset_info_endpoint() -> None:
    response = client.get("/api/v1/spacecraft/dataset-info")
    assert response.status_code == 200
    data = response.json()
    assert data["total_channels"] == 82
    assert data["smap_channels"] == 55
    assert data["msl_channels"] == 27
    assert "C-1" in data["baseline_experimental_channels"]


def test_paths_do_not_depend_on_working_directory(monkeypatch, tmp_path) -> None:
    from app.core.config import Settings

    before = Settings().artifacts_path
    monkeypatch.chdir(tmp_path)
    assert Settings().artifacts_path == before
    assert before.parts[-3:] == ("backend", "app", "artifacts")
