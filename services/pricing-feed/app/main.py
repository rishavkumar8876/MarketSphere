from fastapi import FastAPI

app = FastAPI(
    title="MarketSphere Pricing & Feed Engine",
    version="1.0.0",
    description="Deterministic promotion, commission, and catalog feed normalization service",
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "marketsphere-pricing-feed"}
