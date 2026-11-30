from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_user_recommendations_with_history():
    resp = client.get("/v1/recommendations/user/user-tech-1?limit=3")
    assert resp.status_code == 200
    data = resp.json()
    assert data["strategy"] == "collaborative_cooccurrence"
    assert len(data["items"]) == 3
    assert all("reason" in item and len(item["reason"]) > 0 for item in data["items"])


def test_user_recommendations_cold_start_fallback():
    resp = client.get("/v1/recommendations/user/unknown-customer-999?limit=4")
    assert resp.status_code == 200
    data = resp.json()
    assert data["strategy"] == "fallback_trending"
    assert len(data["items"]) == 4
    assert "Cold-start fallback" in data["items"][0]["reason"]


def test_product_recommendations_and_trending_discovery():
    r1 = client.get("/v1/recommendations/product/prod-anc-headphones?limit=2")
    assert r1.status_code == 200
    assert r1.json()["strategy"] == "content_category_similarity"
    assert len(r1.json()["items"]) == 2

    r2 = client.get("/v1/discovery/trending?category=electronics&limit=2")
    assert r2.status_code == 200
    assert all(i["category"] == "electronics" for i in r2.json()["items"])


def test_invalid_limit_rejected():
    resp = client.get("/v1/discovery/trending?limit=100")
    assert resp.status_code == 422
