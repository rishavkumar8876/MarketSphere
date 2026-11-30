import time
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_pricing_deterministic_with_capped_percentage_promo():
    payload = {
        "currency": "USD",
        "items": [{"sku": "TN-01", "unit_price_cents": 20000, "qty": 2}],
        "promotion": {
            "code": "welcome10",
            "discount_type": "PERCENTAGE",
            "value": 10,
            "min_subtotal_cents": 2000,
            "max_discount_cents": 3000,
        },
        "tax_rate_bps": 800,
        "free_shipping_threshold_cents": 10000,
        "flat_shipping_cents": 999,
    }
    r1 = client.post("/v1/pricing/calculate", json=payload)
    r2 = client.post("/v1/pricing/calculate", json=payload)
    assert r1.status_code == 200
    assert r1.json() == r2.json()
    data = r1.json()
    assert data["subtotal_cents"] == 40000
    assert data["discount_cents"] == 3000  # capped at 3000 instead of 4000
    assert data["shipping_cents"] == 0     # free shipping over 10000
    assert data["tax_cents"] == 2960       # 8% of 37000
    assert data["total_cents"] == 39960
    assert data["applied_promotion_code"] == "WELCOME10"


def test_commissions_calculation():
    payload = {
        "items": [
            {"order_item_id": "oi-1", "seller_id": "s-1", "gross_cents": 10000, "commission_rate_bps": 1000},
            {"order_item_id": "oi-2", "seller_id": "s-2", "gross_cents": 5000, "commission_rate_bps": 1200},
        ]
    }
    resp = client.post("/v1/commissions/calculate", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_commission_cents"] == 1600
    assert data["total_net_seller_cents"] == 13400


def test_feed_normalization_handles_valid_and_invalid_rows():
    payload = {
        "items": [
            {"sku": " tn-01 ", "title": "  Wireless Headphones ", "price": "199.99", "currency": "usd", "stock_qty": 10},
            {"sku": "tn-01", "title": "Duplicate SKU", "price": 50.0},
            {"sku": "BAD-PRICE", "title": "Negative", "price": -5.0},
        ]
    }
    resp = client.post("/v1/feeds/normalize", json=payload)
    assert resp.status_code == 200
    data = resp.json()
    assert data["valid_count"] == 1
    assert data["error_count"] == 2
    assert data["normalized"][0]["sku"] == "TN-01"
    assert data["normalized"][0]["price_cents"] == 19999
    assert data["normalized"][0]["currency"] == "USD"


def test_feed_normalization_benchmark_1000_items():
    items = [
        {"sku": f"SKU-{i}", "title": f"Product {i}", "price": 19.95, "stock_qty": 5}
        for i in range(1000)
    ]
    start = time.perf_counter()
    resp = client.post("/v1/feeds/normalize", json={"items": items})
    elapsed_ms = (time.perf_counter() - start) * 1000
    assert resp.status_code == 200
    assert resp.json()["valid_count"] == 1000
    assert elapsed_ms < 1000
