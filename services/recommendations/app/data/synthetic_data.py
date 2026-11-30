SYNTHETIC_PRODUCTS = [
    {
        "product_id": "prod-anc-headphones",
        "slug": "noise-canceling-wireless-headphones",
        "title": "Noise-Canceling Wireless Headphones",
        "category": "electronics",
        "popularity_score": 98,
    },
    {
        "product_id": "prod-mech-kb",
        "slug": "mechanical-keyboard-75",
        "title": "Mechanical Keyboard 75%",
        "category": "electronics",
        "popularity_score": 91,
    },
    {
        "product_id": "prod-leather-sleeve",
        "slug": "limited-leather-laptop-sleeve",
        "title": "Limited Edition Leather Laptop Sleeve",
        "category": "accessories",
        "popularity_score": 87,
    },
    {
        "product_id": "prod-coffee-set",
        "slug": "ceramic-pour-over-coffee-set",
        "title": "Ceramic Pour-Over Coffee Set",
        "category": "home-living",
        "popularity_score": 84,
    },
    {
        "product_id": "prod-usbc-hub",
        "slug": "aluminum-usbc-dock-pro",
        "title": "Aluminum USB-C Dock Pro",
        "category": "electronics",
        "popularity_score": 80,
    },
]

# Synthetic browsing & purchase history (user_id -> list of (product_id, event_type))
SYNTHETIC_INTERACTIONS: dict[str, list[tuple[str, str]]] = {
    "user-tech-1": [
        ("prod-anc-headphones", "purchase"),
        ("prod-mech-kb", "view"),
    ],
    "user-tech-2": [
        ("prod-anc-headphones", "purchase"),
        ("prod-usbc-hub", "purchase"),
        ("prod-leather-sleeve", "cart"),
    ],
    "user-home-1": [
        ("prod-coffee-set", "purchase"),
        ("prod-leather-sleeve", "view"),
    ],
}

EVENT_WEIGHTS = {
    "purchase": 3.0,
    "cart": 2.0,
    "view": 1.0,
}
