'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Star, ShieldCheck, Truck, Lock } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { useToast } from '@/components/Providers';
import { ProductVisual } from '@/components/ProductVisual';

interface Variant {
  id: string;
  sku: string;
  title: string;
  price_cents: string;
  available_qty: number;
}

interface ProductDetail {
  id: string;
  title: string;
  slug: string;
  description: string;
  brand: string | null;
  seller_name: string;
  category_slug: string | null;
  image_url: string | null;
  variants: Variant[];
  reviews: { id: string; rating: number; comment: string | null; author_name: string }[];
}

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['product', params.slug],
    queryFn: () => apiFetch<ProductDetail>(`/products/${params.slug}`),
  });

  const activeVariant =
    data?.variants.find((v) => v.id === selectedVariantId) ?? data?.variants[0];

  const addToCart = async (redirectToCart: boolean) => {
    if (!accessToken) {
      toast('Please sign in first to add items to your cart', 'error');
      router.push('/login');
      return;
    }
    if (!activeVariant) return;
    try {
      await apiFetch('/cart/items', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ variantId: activeVariant.id, qty }),
      });
      qc.invalidateQueries({ queryKey: ['cart'] });
      toast('Added to cart');
      if (redirectToCart) router.push('/cart');
    } catch (err: any) {
      toast(err.message || 'Could not add to cart', 'error');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !data) {
      toast('Sign in to post a review', 'error');
      return;
    }
    try {
      await apiFetch(`/products/${data.id}/reviews`, {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ rating, comment }),
      });
      toast('Review submitted');
      setComment('');
      qc.invalidateQueries({ queryKey: ['product', params.slug] });
    } catch (err: any) {
      toast(err.message || 'Could not submit review', 'error');
    }
  };

  if (isLoading) return <main className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-500">Loading product...</main>;
  if (isError || !data) return <main className="mx-auto max-w-6xl px-4 py-12 text-sm text-rose-600">Product not found.</main>;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 space-y-8">
      <div className="rounded-xl bg-white p-6 sm:p-8 border border-slate-200 shadow-sm grid gap-8 lg:grid-cols-12">
        {/* Left: Product Visual */}
        <div className="lg:col-span-4">
          <ProductVisual slug={data.slug} imageUrl={data.image_url} categorySlug={data.category_slug} title={data.title} size="lg" />
        </div>

        {/* Center: Details & Variant Selector */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <p className="text-xs font-semibold text-indigo-600">
              Brand: {data.brand || 'MarketSphere'} · Sold by {data.seller_name}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-slate-900">{data.title}</h1>
            <div className="mt-2 flex items-center gap-1.5 text-amber-500">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} className="h-4 w-4 fill-current" />
              ))}
              <span className="text-xs text-slate-600 ml-1">
                {data.reviews.length} customer review(s)
              </span>
            </div>
          </div>

          <div className="border-t border-b py-4">
            <p className="text-3xl font-extrabold text-slate-900">
              {activeVariant ? formatMoney(activeVariant.price_cents) : 'N/A'}
            </p>
            <p className="mt-1 text-xs text-slate-500">Inclusive of verified seller warranty</p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
              Select Variant / SKU
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {data.variants.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
                    activeVariant?.id === v.id
                      ? 'border-amber-500 bg-amber-50 text-slate-900 ring-1 ring-amber-500'
                      : 'bg-white text-slate-700 hover:border-slate-400'
                  }`}
                >
                  {v.title} · {formatMoney(v.price_cents)}
                </button>
              ))}
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{data.description}</p>
        </div>

        {/* Right: Amazon-style Buy Box */}
        <div className="lg:col-span-3">
          <div className="rounded-xl border border-slate-200 p-5 space-y-4 bg-slate-50/50">
            <p className="text-2xl font-extrabold text-slate-900">
              {activeVariant ? formatMoney(activeVariant.price_cents) : 'N/A'}
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Truck className="h-4 w-4 text-indigo-600" />
              <span>FREE delivery on orders over $100</span>
            </div>

            {activeVariant && activeVariant.available_qty > 0 ? (
              <p className="text-sm font-bold text-emerald-700">
                {activeVariant.available_qty === 1
                  ? 'Only 1 left in stock — order soon.'
                  : `In Stock (${activeVariant.available_qty} available)`}
              </p>
            ) : (
              <p className="text-sm font-bold text-rose-600">Currently unavailable</p>
            )}

            <div className="flex items-center justify-between text-sm">
              <label htmlFor="qty-select" className="font-medium text-slate-700">Quantity:</label>
              <input
                id="qty-select"
                type="number"
                min={1}
                max={Math.max(1, activeVariant?.available_qty ?? 1)}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-20 rounded-md border bg-white px-2.5 py-1.5 text-sm"
              />
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                onClick={() => addToCart(false)}
                disabled={!activeVariant || activeVariant.available_qty <= 0}
                className="w-full rounded-full bg-[#ffd814] hover:bg-[#f7ca00] py-2.5 text-sm font-bold text-slate-900 shadow-sm disabled:opacity-50 transition"
              >
                Add to Cart
              </button>
              <button
                onClick={() => addToCart(true)}
                disabled={!activeVariant || activeVariant.available_qty <= 0}
                className="w-full rounded-full bg-[#ffa41c] hover:bg-[#fa8900] py-2.5 text-sm font-bold text-slate-900 shadow-sm disabled:opacity-50 transition"
              >
                Buy Now
              </button>
            </div>

            <div className="pt-3 border-t text-xs text-slate-500 space-y-1.5">
              <div className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                <span>Secure transaction</span>
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                <span>15-min atomic stock reservation</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews + Interactive Form */}
      <section className="rounded-xl bg-white p-6 sm:p-8 border border-slate-200 shadow-sm grid gap-8 lg:grid-cols-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Write a Customer Review</h2>
          <form onSubmit={handleReviewSubmit} className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Rating</label>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-md border px-3 py-2 text-sm bg-white"
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>{r} Stars</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Comment</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="Share your experience with this product..."
                className="w-full rounded-md border px-3 py-2 text-sm"
              />
            </div>
            <button className="rounded-md bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white">
              Submit Review
            </button>
          </form>
        </div>

        <div className="lg:col-span-2">
          <h2 className="text-lg font-bold text-slate-900">Top Reviews</h2>
          {data.reviews.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No reviews yet. Be the first to review!</p>
          ) : (
            <ul className="mt-4 divide-y">
              {data.reviews.map((r) => (
                <li key={r.id} className="py-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-900">{r.author_name}</span>
                    <span className="text-amber-500 font-bold">{'★'.repeat(r.rating)}</span>
                  </div>
                  {r.comment && <p className="mt-1.5 text-sm text-slate-600">{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
