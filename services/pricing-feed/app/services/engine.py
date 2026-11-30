import re
from decimal import Decimal, ROUND_HALF_UP
from app.models.schemas import (
    CommissionCalculateRequest,
    CommissionCalculateResponse,
    CommissionItemResult,
    FeedNormalizeRequest,
    FeedNormalizeResponse,
    FeedRowError,
    NormalizedFeedItem,
    PricingCalculateRequest,
    PricingCalculateResponse,
    RawFeedItem,
)


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "item"


def calculate_pricing(req: PricingCalculateRequest) -> PricingCalculateResponse:
    subtotal = sum(item.unit_price_cents * item.qty for item in req.items)
    discount = 0
    applied_code: str | None = None

    if req.promotion and subtotal >= req.promotion.min_subtotal_cents:
        if req.promotion.discount_type == "PERCENTAGE":
            discount = (subtotal * req.promotion.value) // 100
        else:
            discount = req.promotion.value

        if req.promotion.max_discount_cents is not None:
            discount = min(discount, req.promotion.max_discount_cents)

        discount = min(discount, subtotal)
        applied_code = req.promotion.code.upper()

    taxable = subtotal - discount
    shipping = 0 if subtotal >= req.free_shipping_threshold_cents else req.flat_shipping_cents
    tax = (taxable * req.tax_rate_bps) // 10000
    total = max(0, taxable + shipping + tax)

    return PricingCalculateResponse(
        currency=req.currency.upper(),
        subtotal_cents=subtotal,
        discount_cents=discount,
        shipping_cents=shipping,
        tax_cents=tax,
        total_cents=total,
        applied_promotion_code=applied_code,
    )


def calculate_commissions(req: CommissionCalculateRequest) -> CommissionCalculateResponse:
    results: list[CommissionItemResult] = []
    total_commission = 0
    total_net = 0

    for item in req.items:
        commission = (item.gross_cents * item.commission_rate_bps) // 10000
        net = item.gross_cents - commission
        results.append(
            CommissionItemResult(
                order_item_id=item.order_item_id,
                seller_id=item.seller_id,
                gross_cents=item.gross_cents,
                commission_rate_bps=item.commission_rate_bps,
                commission_cents=commission,
                net_seller_cents=net,
            )
        )
        total_commission += commission
        total_net += net

    return CommissionCalculateResponse(
        results=results,
        total_commission_cents=total_commission,
        total_net_seller_cents=total_net,
    )


def normalize_feed(req: FeedNormalizeRequest) -> FeedNormalizeResponse:
    normalized: list[NormalizedFeedItem] = []
    errors: list[FeedRowError] = []
    seen_skus: set[str] = set()

    for idx, raw in enumerate(req.items):
        try:
            parsed = RawFeedItem.model_validate(raw)
            sku_upper = parsed.sku.upper()
            if not sku_upper:
                raise ValueError("SKU cannot be empty")
            if sku_upper in seen_skus:
                raise ValueError(f"Duplicate SKU in batch: {sku_upper}")
            seen_skus.add(sku_upper)

            if not parsed.title:
                raise ValueError("Title cannot be empty")

            price_dec = Decimal(str(parsed.price))
            if price_dec < 0:
                raise ValueError("Price must be non-negative")
            price_cents = int((price_dec * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))

            if parsed.stock_qty < 0:
                raise ValueError("stock_qty must be non-negative")

            currency = parsed.currency.strip().upper()
            if len(currency) != 3:
                raise ValueError("Currency must be a 3-letter ISO code")

            normalized.append(
                NormalizedFeedItem(
                    sku=sku_upper,
                    title=parsed.title,
                    slug=_slugify(parsed.title),
                    price_cents=price_cents,
                    currency=currency,
                    category_slug=_slugify(parsed.category),
                    brand=parsed.brand.strip() if parsed.brand else None,
                    stock_qty=parsed.stock_qty,
                )
            )
        except Exception as exc:
            errors.append(
                FeedRowError(
                    row_index=idx,
                    sku=str(raw.get("sku")) if isinstance(raw, dict) and "sku" in raw else None,
                    error=str(exc),
                )
            )

    return FeedNormalizeResponse(
        normalized=normalized,
        errors=errors,
        processed_count=len(req.items),
        valid_count=len(normalized),
        error_count=len(errors),
    )
