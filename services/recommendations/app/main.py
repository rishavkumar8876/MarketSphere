from fastapi import FastAPI

app = FastAPI(
    title="MarketSphere Recommendation Service",
    version="1.0.0",
    description="Product recommendation and discovery service with explainable fallbacks",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "marketsphere-recommendations"}
