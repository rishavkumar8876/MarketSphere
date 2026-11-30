from fastapi import FastAPI, Query
from app.services.recommender import (
    RecommendationResponse,
    discover_trending,
    recommend_for_product,
    recommend_for_user,
)

app = FastAPI(
    title="MarketSphere Recommendation Service",
    version="1.0.0",
    description="Product recommendation and discovery service with explainable fallbacks",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "marketsphere-recommendations"}


@app.get("/v1/recommendations/user/{user_id}", response_model=RecommendationResponse)
def user_recommendations(
    user_id: str,
    limit: int = Query(default=5, ge=1, le=20),
) -> RecommendationResponse:
    return recommend_for_user(user_id=user_id, limit=limit)


@app.get("/v1/recommendations/product/{product_id}", response_model=RecommendationResponse)
def product_recommendations(
    product_id: str,
    limit: int = Query(default=4, ge=1, le=20),
) -> RecommendationResponse:
    return recommend_for_product(product_id=product_id, limit=limit)


@app.get("/v1/discovery/trending", response_model=RecommendationResponse)
def trending_discovery(
    category: str | None = Query(default=None),
    limit: int = Query(default=5, ge=1, le=20),
) -> RecommendationResponse:
    return discover_trending(category=category, limit=limit)
