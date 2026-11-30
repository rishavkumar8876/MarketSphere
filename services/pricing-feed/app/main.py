import os
from fastapi import FastAPI, Header, HTTPException
from app.models.schemas import (
    CommissionCalculateRequest,
    CommissionCalculateResponse,
    FeedNormalizeRequest,
    FeedNormalizeResponse,
    PricingCalculateRequest,
    PricingCalculateResponse,
)
from app.services.engine import calculate_commissions, calculate_pricing, normalize_feed

app = FastAPI(
    title="MarketSphere Pricing & Feed Engine",
    version="1.0.0",
    description="Deterministic promotion, commission, and catalog feed normalization service",
)

EXPECTED_INTERNAL_KEY = os.getenv("INTERNAL_SERVICE_KEY", "")


def _verify_internal_key(x_internal_service_key: str | None) -> None:
    if EXPECTED_INTERNAL_KEY and x_internal_service_key != EXPECTED_INTERNAL_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal service key")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "marketsphere-pricing-feed"}


@app.post("/v1/pricing/calculate", response_model=PricingCalculateResponse)
def pricing_calculate(
    payload: PricingCalculateRequest,
    x_internal_service_key: str | None = Header(default=None),
) -> PricingCalculateResponse:
    _verify_internal_key(x_internal_service_key)
    return calculate_pricing(payload)


@app.post("/v1/commissions/calculate", response_model=CommissionCalculateResponse)
def commissions_calculate(
    payload: CommissionCalculateRequest,
    x_internal_service_key: str | None = Header(default=None),
) -> CommissionCalculateResponse:
    _verify_internal_key(x_internal_service_key)
    return calculate_commissions(payload)


@app.post("/v1/feeds/normalize", response_model=FeedNormalizeResponse)
def feeds_normalize(
    payload: FeedNormalizeRequest,
    x_internal_service_key: str | None = Header(default=None),
) -> FeedNormalizeResponse:
    _verify_internal_key(x_internal_service_key)
    return normalize_feed(payload)
