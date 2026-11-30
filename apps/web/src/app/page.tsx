'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  ChevronLeft,
  ChevronRight,
  Star,
  Truck,
  ShieldCheck,
  Sparkles,
  Laptop,
  Home,
  Watch,
  Tag,
} from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { ProductVisual } from '@/components/ProductVisual';

const HERO_SLIDES = [
  {
    badge: 'LIMITED TIME DEALS',
    title: 'Upgrade Your Tech Workspace',
    subtitle: 'Studio ANC headphones, hot-swappable mechanical keyboards & accessories from verified sellers.',
    ctaLabel: 'Shop Electronics',
    ctaHref: '/products?category=electronics',
    gradient: 'from-[#131921] via-[#1f2937] to-indigo-900',
  },
  {
    badge: 'WELCOME10 — EXTRA 10% OFF',
    title: 'Handcrafted Home & Living',
    subtitle: 'Artisan pour-over coffee sets and everyday essentials with free shipping over $100.',
    ctaLabel: 'Explore Home & Living',
    ctaHref: '/products?category=home-living',
    gradient: 'from-amber-900 via-stone-800 to-[#232f3e]',
  },
  {
    badge: 'MULTI-VENDOR MARKETPLACE',
    title: 'Sell to Thousands on MarketSphere',
    subtitle: 'Real-time inventory reservation, automated settlements, and seller analytics.',
    ctaLabel: 'Open Seller Central',
    ctaHref: '/seller',
    gradient: 'from-emerald-900 via-teal-900 to-[#131921]',
  },
];

interface ProductItem {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  seller_name: string;
  category_name: string | null;
  category_slug: string | null;
  min_price_cents: string | null;
  available_qty: number;
}

interface RecommendationResp {
  strategy: string;
  items: {
    product_id: string;
    slug: string;
    title: string;
    category: string;
    score: number;
    reason: string;
  }[];
}

export default function HomePage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const { user } = useSelector((s: RootState) => s.auth);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['home-products'],
    queryFn: () =>
      apiFetch<{ items: ProductItem[] }>('/products?limit=8&sort=newest'),
  });

  const { data: recsData } = useQuery({
    queryKey: ['home-recs', user?.id],
    queryFn: () =>
      apiFetch<RecommendationResp>(
        `/recommendations?limit=4${user?.id ? `&userId=${encodeURIComponent(user.id)}` : ''}`
      ),
  });

  const slide = HERO_SLIDES[slideIdx];

  return (
    <main className="pb-12">
      {/* Interactive Hero Carousel */}
      <section className={`relative bg-gradient-to-r ${slide.gradient} text-white transition-all duration-500`}>
        <div className="mx-auto max-w-7xl px-6 sm:px-10 py-14 sm:py-20 flex flex-col justify-center min-h-[280px]">
          <span className="inline-block w-fit rounded-full bg-[#febd69] px-3 py-1 text-[11px] font-extrabold tracking-wide text-slate-900">
            {slide.badge}
          </span>
          <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight max-w-2xl">
            {slide.title}
          </h1>
          <p className="mt-3 max-w-xl text-sm sm:text-base text-slate-200">
            {slide.subtitle}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={slide.ctaHref}
              className="rounded-md bg-[#febd69] hover:bg-[#f3a847] px-6 py-2.5 text-sm font-bold text-slate-900 shadow transition"
            >
              {slide.ctaLabel}
            </Link>
            <Link
              href="/products"
              className="rounded-md border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              Browse All Deals
            </Link>
          </div>
        </div>

        <button
          aria-label="Previous banner"
          onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
          className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/30 hover:bg-black/50 p-2 text-white transition"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          aria-label="Next banner"
          onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/30 hover:bg-black/50 p-2 text-white transition"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
          {HERO_SLIDES.map((_, i) => (
            <button
              key={i}
              aria-label={`Slide ${i + 1}`}
              onClick={() => setSlideIdx(i)}
              className={`h-2 rounded-full transition-all ${
                i === slideIdx ? 'w-6 bg-[#febd69]' : 'w-2 bg-white/40'
              }`}
            />
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 -mt-6 relative z-10 space-y-8">
        {/* Category Quick Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { name: 'Electronics', desc: 'Audio, Keyboards & Gear', href: '/products?category=electronics', icon: Laptop, color: 'text-indigo-600 bg-indigo-50' },
            { name: 'Home & Living', desc: 'Coffee, Kitchen & Decor', href: '/products?category=home-living', icon: Home, color: 'text-amber-600 bg-amber-50' },
            { name: 'Accessories', desc: 'Sleeves, Bags & Carry', href: '/products?category=accessories', icon: Watch, color: 'text-emerald-600 bg-emerald-50' },
            { name: "Today's Deals", desc: 'Use code WELCOME10', href: '/products?sort=price_asc', icon: Tag, color: 'text-rose-600 bg-rose-50' },
          ].map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="rounded-xl bg-white p-5 shadow-sm border border-slate-200 hover:shadow-md hover:border-amber-400 transition flex items-center gap-4"
            >
              <div className={`rounded-lg p-3 ${cat.color}`}>
                <cat.icon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-sm sm:text-base">{cat.name}</h2>
                <p className="text-xs text-slate-500">{cat.desc}</p>
              </div>
            </Link>
          ))}
        </section>

        {/* Live Featured Products Grid */}
        <section className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Featured Marketplace Deals</h2>
              <p className="text-xs text-slate-500">Live stock &amp; pricing from verified MarketSphere sellers</p>
            </div>
            <Link href="/products" className="text-sm font-semibold text-indigo-600 hover:underline">
              See all products →
            </Link>
          </div>

          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {(productsData?.items ?? []).map((p) => (
                <Link
                  key={p.id}
                  href={`/products/${p.slug}`}
                  className="group rounded-lg border border-slate-200 p-4 hover:shadow-md hover:border-amber-400 transition flex flex-col justify-between bg-white"
                >
                  <div>
                    <ProductVisual slug={p.slug} categorySlug={p.category_slug} />
                    <div className="mt-3">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
                        {p.category_name || 'Marketplace'}
                      </span>
                      <h3 className="mt-1 font-semibold text-slate-900 group-hover:text-indigo-700 line-clamp-2 text-sm">
                        {p.title}
                      </h3>
                      <div className="mt-1.5 flex items-center gap-1 text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="h-3.5 w-3.5 fill-current" />
                        ))}
                        <span className="text-xs text-slate-500 ml-1">(4.8)</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">by {p.seller_name}</p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="flex items-baseline justify-between">
                      <span className="text-lg font-extrabold text-slate-900">
                        {p.min_price_cents ? formatMoney(p.min_price_cents) : 'N/A'}
                      </span>
                      {p.available_qty === 1 ? (
                        <span className="text-[11px] font-bold text-rose-600">Only 1 left!</span>
                      ) : p.available_qty > 0 ? (
                        <span className="text-[11px] font-semibold text-emerald-700">In Stock</span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Out of Stock</span>
                      )}
                    </div>
                    <span className="mt-2 block w-full text-center rounded-md bg-[#ffd814] group-hover:bg-[#f7ca00] py-1.5 text-xs font-bold text-slate-900 transition">
                      View Options
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Python Recommendation Service Carousel */}
        {recsData && recsData.items.length > 0 && (
          <section className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-bold text-slate-900">Recommended For You</h2>
              <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                {recsData.strategy}
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recsData.items.map((item) => (
                <Link
                  key={item.product_id}
                  href={`/products/${item.slug}`}
                  className="rounded-lg border border-slate-200 p-4 hover:border-indigo-300 transition flex flex-col gap-2"
                >
                  <ProductVisual slug={item.slug} categorySlug={item.category} />
                  <h3 className="font-semibold text-sm text-slate-900 line-clamp-1">{item.title}</h3>
                  <p className="text-xs text-slate-500 line-clamp-2">{item.reason}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Marketplace Trust Bar */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-5 border border-slate-200 flex items-center gap-4">
            <Truck className="h-8 w-8 text-indigo-600 shrink-0" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">Free Shipping Over $100</h3>
              <p className="text-xs text-slate-500">Tracked warehouse fulfillment to your door</p>
            </div>
          </div>
          <div className="rounded-xl bg-white p-5 border border-slate-200 flex items-center gap-4">
            <ShieldCheck className="h-8 w-8 text-emerald-600 shrink-0" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">Concurrency-Safe Reservations</h3>
              <p className="text-xs text-slate-500">15-minute stock lock guarantees zero overselling</p>
            </div>
          </div>
          <div className="rounded-xl bg-white p-5 border border-slate-200 flex items-center gap-4">
            <Star className="h-8 w-8 text-amber-500 shrink-0" />
            <div>
              <h3 className="font-bold text-sm text-slate-900">Easy Returns &amp; Support</h3>
              <p className="text-xs text-slate-500">Hassle-free return requests &amp; dispute resolution</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
