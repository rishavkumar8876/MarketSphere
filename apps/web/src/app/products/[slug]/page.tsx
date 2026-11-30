'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { useToast } from '@/components/Providers';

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
  description: string;
  brand: string | null;
  seller_name: string;
  variants: Variant[];
  reviews: { id: string; rating: number; comment: string | null; author_name: string }[];
}

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [qty, setQty] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['product', params.slug],
    queryFn: () => apiFetch<ProductDetail>(`/products/${params.slug}`),
  });

  const activeVariant =
    data?.variants.find((v) => v.id === selectedVariantId) ?? data?.variants[0];

  const handleAddToCart = async () => {
    if (!accessToken) {
      toast('Please sign in first to add items to your cart', 'error');
      return;
    }
    if (!activeVariant) return;
    try {
      await apiFetch('/cart/items', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ variantId: activeVariant.id, qty }),
      });
      toast('Added to cart');
    } catch (err: any) {
      toast(err.message || 'Could not add to cart', 'error');
    }
  };

  if (isLoading) return <main className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading...</main>;
  if (isError || !data) return <main className="mx-auto max-w-5xl px-4 py-12 text-sm text-rose-600">Product not found.</main>;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="rounded-xl border bg-white p-8 shadow-sm">
        <p className="text-xs font-medium text-indigo-600">Sold by {data.seller_name}</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">{data.title}</h1>
        <p className="mt-4 text-slate-600">{data.description}</p>

        <div className="mt-6">
          <h2 className="text-sm font-semibold text-slate-700">Select Variant / SKU</h2>
          <div className="mt-2 flex flex-wrap gap-3">
            {data.variants.map((v) => (
              <button
                key={v.id}
                onClick={() => setSelectedVariantId(v.id)}
                className={`rounded-lg border px-4 py-2 text-sm ${
                  activeVariant?.id === v.id
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 font-semibold'
                    : 'bg-white text-slate-700'
                }`}
              >
                {v.title} — {formatMoney(v.price_cents)} ({v.available_qty} avail)
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center gap-4">
          <input
            type="number"
            min={1}
            max={Math.max(1, activeVariant?.available_qty ?? 1)}
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
            className="w-20 rounded-md border px-3 py-2 text-sm"
          />
          <button
            onClick={handleAddToCart}
            disabled={!activeVariant || activeVariant.available_qty <= 0}
            className="rounded-md bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {activeVariant && activeVariant.available_qty > 0 ? 'Add to Cart' : 'Out of Stock'}
          </button>
        </div>
      </div>

      <section className="mt-8 rounded-xl border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Customer Reviews</h2>
        {data.reviews.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No reviews yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {data.reviews.map((r) => (
              <li key={r.id} className="border-b pb-3 last:border-b-0">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-900">{r.author_name}</span>
                  <span className="text-amber-600">{r.rating} / 5</span>
                </div>
                {r.comment && <p className="mt-1 text-sm text-slate-600">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
