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
  Clock,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { RootState } from '@/store';
import { ProductVisual } from '@/components/ProductVisual';
import { ProductCard, StorefrontProduct } from '@/components/ProductCard';
import { QuickViewModal } from '@/components/QuickViewModal';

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
  const [quickViewSlug, setQuickViewSlug] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(4 * 3600 + 23 * 60 + 15);
  const { user } = useSelector((s: RootState) => s.auth);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const tick = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 4 * 3600));
    }, 1000);
    return () => clearInterval(tick);
  }, []);

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['home-products'],
    queryFn: () =>
      apiFetch<{ items: StorefrontProduct[] }>('/products?limit=8&sort=newest'),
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

        {/* Live Featured Products Grid with Countdown & Quick View */}
        <section className="rounded-xl bg-white p-6 shadow-sm border border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold text-slate-900">Featured Marketplace Deals</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-bold text-rose-700">
                <Clock className="h-3.5 w-3.5" /> Ends in {hrs}:{mins}:{secs}
              </span>
            </div>
            <Link href="/products" className="text-sm font-semibold text-indigo-600 hover:underline">
              See all products →
            </Link>
          </div>

          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-80 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {(productsData?.items ?? []).map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onQuickView={(slug) => setQuickViewSlug(slug)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Python Recommendation Service Strip */}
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
                  className="group rounded-lg border border-slate-200 p-4 hover:border-indigo-300 hover:shadow-md transition flex flex-col gap-2"
                >
                  <ProductVisual slug={item.slug} categorySlug={item.category} title={item.title} />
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

      {quickViewSlug && (
        <QuickViewModal slug={quickViewSlug} onClose={() => setQuickViewSlug(null)} />
      )}
    </main>
  );
}
