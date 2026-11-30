from collections import defaultdict
from pydantic import BaseModel
from app.data.synthetic_data import EVENT_WEIGHTS, SYNTHETIC_INTERACTIONS, SYNTHETIC_PRODUCTS


class RecommendationItem(BaseModel):
    product_id: str
    slug: str
    title: str
    category: str
    score: float
    reason: str


class RecommendationResponse(BaseModel):
    strategy: str
    items: list[RecommendationItem]


_PRODUCT_BY_ID = {p["product_id"]: p for p in SYNTHETIC_PRODUCTS}


def _fallback_trending(limit: int, category: str | None = None, exclude: set[str] | None = None) -> list[RecommendationItem]:
    excluded = exclude or set()
    candidates = [
        p for p in SYNTHETIC_PRODUCTS
        if p["product_id"] not in excluded and (category is None or p["category"] == category)
    ]
    candidates.sort(key=lambda p: p["popularity_score"], reverse=True)
    return [
        RecommendationItem(
            product_id=p["product_id"],
            slug=p["slug"],
            title=p["title"],
            category=p["category"],
            score=float(p["popularity_score"]),
            reason=f"Cold-start fallback: popular in {p['category']}",
        )
        for p in candidates[:limit]
    ]


def recommend_for_user(user_id: str, limit: int = 5) -> RecommendationResponse:
    history = SYNTHETIC_INTERACTIONS.get(user_id)
    if not history:
        return RecommendationResponse(
            strategy="fallback_trending",
            items=_fallback_trending(limit),
        )

    seen_products = {pid for pid, _ in history}
    scores: dict[str, float] = defaultdict(float)

    # Co-occurrence collaborative filtering over synthetic sessions
    for other_uid, other_events in SYNTHETIC_INTERACTIONS.items():
        if other_uid == user_id:
            continue
        other_pids = {pid for pid, _ in other_events}
        overlap = seen_products.intersection(other_pids)
        if not overlap:
            continue
        for pid, ev in other_events:
            if pid not in seen_products:
                scores[pid] += EVENT_WEIGHTS.get(ev, 1.0) * len(overlap)

    if not scores:
        # Category-affinity fallback
        preferred_cat = _PRODUCT_BY_ID.get(history[0][0], {}).get("category")
        return RecommendationResponse(
            strategy="category_fallback",
            items=_fallback_trending(limit, category=preferred_cat, exclude=seen_products),
        )

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)[:limit]
    items = [
        RecommendationItem(
            product_id=pid,
            slug=_PRODUCT_BY_ID[pid]["slug"],
            title=_PRODUCT_BY_ID[pid]["title"],
            category=_PRODUCT_BY_ID[pid]["category"],
            score=round(score, 2),
            reason="Recommended based on shoppers with similar browsing and purchase history",
        )
        for pid, score in ranked
        if pid in _PRODUCT_BY_ID
    ]

    if len(items) < limit:
        existing_ids = seen_products.union({i.product_id for i in items})
        items.extend(_fallback_trending(limit - len(items), exclude=existing_ids))

    return RecommendationResponse(strategy="collaborative_cooccurrence", items=items[:limit])


def recommend_for_product(product_id: str, limit: int = 4) -> RecommendationResponse:
    target = _PRODUCT_BY_ID.get(product_id)
    if not target:
        return RecommendationResponse(
            strategy="fallback_trending",
            items=_fallback_trending(limit),
        )

    same_category = _fallback_trending(limit, category=target["category"], exclude={product_id})
    if len(same_category) < limit:
        existing = {product_id}.union({i.product_id for i in same_category})
        same_category.extend(_fallback_trending(limit - len(same_category), exclude=existing))

    for item in same_category:
        if item.category == target["category"]:
            item.reason = f"Similar item in {target['category']}"

    return RecommendationResponse(strategy="content_category_similarity", items=same_category[:limit])


def discover_trending(category: str | None = None, limit: int = 5) -> RecommendationResponse:
    return RecommendationResponse(
        strategy="discovery_trending",
        items=_fallback_trending(limit, category=category),
    )
