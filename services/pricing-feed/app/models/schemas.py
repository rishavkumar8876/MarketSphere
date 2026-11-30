from typing import Literal
from pydantic import BaseModel, Field, field_validator


class LineItemInput(BaseModel):
    sku: str = Field(min_length=1, max_length=100)
    unit_price_cents: int = Field(ge=0)
    qty: int = Field(ge=1, le=1000)
    category_slug: str = "general"


class PromotionRule(BaseModel):
    code: str
    discount_type: Literal["PERCENTAGE", "FIXED_CENTS"]
    value: int = Field(gt=0)
    min_subtotal_cents: int = Field(default=0, ge=0)
    max_discount_cents: int | None = Field(default=None, ge=0)


class PricingCalculateRequest(BaseModel):
    currency: str = Field(default="USD", min_length=3, max_length=3)
    items: list[LineItemInput] = Field(min_length=1)
    promotion: PromotionRule | None = None
    tax_rate_bps: int = Field(default=800, ge=0, le=3000)
    free_shipping_threshold_cents: int = Field(default=10000, ge=0)
    flat_shipping_cents: int = Field(default=999, ge=0)


class PricingCalculateResponse(BaseModel):
    currency: str
    subtotal_cents: int
    discount_cents: int
    shipping_cents: int
    tax_cents: int
    total_cents: int
    applied_promotion_code: str | None = None


class CommissionItemInput(BaseModel):
    order_item_id: str
    seller_id: str
    gross_cents: int = Field(ge=0)
    commission_rate_bps: int = Field(ge=0, le=5000)


class CommissionItemResult(BaseModel):
    order_item_id: str
    seller_id: str
    gross_cents: int
    commission_rate_bps: int
    commission_cents: int
    net_seller_cents: int


class CommissionCalculateRequest(BaseModel):
    items: list[CommissionItemInput] = Field(min_length=1)


class CommissionCalculateResponse(BaseModel):
    results: list[CommissionItemResult]
    total_commission_cents: int
    total_net_seller_cents: int


class RawFeedItem(BaseModel):
    sku: str
    title: str
    price: float | str
    currency: str = "usd"
    category: str = "General"
    brand: str | None = None
    stock_qty: int = 0

    @field_validator("sku", "title", mode="before")
    @classmethod
    def strip_text(cls, v: object) -> str:
        if not isinstance(v, str):
            raise ValueError("Must be a string")
        return v.strip()


class NormalizedFeedItem(BaseModel):
    sku: str
    title: str
    slug: str
    price_cents: int
    currency: str
    category_slug: str
    brand: str | None
    stock_qty: int


class FeedRowError(BaseModel):
    row_index: int
    sku: str | None
    error: str


class FeedNormalizeRequest(BaseModel):
    items: list[dict] = Field(min_length=1, max_length=5000)


class FeedNormalizeResponse(BaseModel):
    normalized: list[NormalizedFeedItem]
    errors: list[FeedRowError]
    processed_count: int
    valid_count: int
    error_count: int
