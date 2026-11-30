'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { X, Star, ShoppingCart, ShieldCheck } from 'lucide-react';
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
  seller_name: string;
  image_url: string | null;
  variants: Variant[];
}

export function QuickViewModal({
  slug,
  onClose,
}: {
  slug: string;
  onClose: () => void;
}) {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const qc = useQueryClient();
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [qty, setQty] = useState(1);
  const [adding, setAdding] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['quick-view', slug],
    queryFn: () => apiFetch<ProductDetail>(`/products/${slug}`),
  });

  const activeVariant =
    data?.variants.find((v) => v.id === selectedVariantId) ?? data?.variants[0];

  const handleAdd = async () => {
    if (!accessToken) {
      toast('Please sign in first to add items to your cart', 'error');
      return;
    }
    if (!activeVariant) return;
    setAdding(true);
    try {
      await apiFetch('/cart/items', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ variantId: activeVariant.id, qty }),
      });
      qc.invalidateQueries({ queryKey: ['cart'] });
      toast('Added to cart!');
      onClose();
    } catch (err: any) {
      toast(err.message || 'Could not add to cart', 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full p-6 relative shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
        <button
          aria-label="Close quick view"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        {isLoading || !data ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-500">
            Loading product details...
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2">
            <ProductVisual slug={data.slug} imageUrl={data.image_url} title={data.title} size="lg" />
            <div className="flex flex-col justify-between space-y-4">
              <div>
                <p className="text-xs font-semibold text-indigo-600">Sold by {data.seller_name}</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900">{data.title}</h2>
                <div className="mt-1 flex items-center gap-1 text-amber-500">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className="h-3.5 w-3.5 fill-current" />
                  ))}
                  <span className="text-xs text-slate-500 ml-1">4.8</span>
                </div>
                <p className="mt-3 text-2xl font-extrabold text-slate-900">
                  {activeVariant ? formatMoney(activeVariant.price_cents) : 'N/A'}
                </p>
                <p className="mt-2 text-xs text-slate-600 line-clamp-3">{data.description}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {data.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        activeVariant?.id === v.id
                          ? 'border-amber-500 bg-amber-50 text-slate-900'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {v.title}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-3 border-t">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-700">
                    {activeVariant && activeVariant.available_qty > 0
                      ? `${activeVariant.available_qty} in stock`
                      : 'Out of stock'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span>Qty:</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, activeVariant?.available_qty ?? 1)}
                      value={qty}
                      onChange={(e) => setQty(Number(e.target.value))}
                      className="w-14 rounded border px-2 py-1 text-xs"
                    />
                  </div>
                </div>

                <button
                  onClick={handleAdd}
                  disabled={adding || !activeVariant || activeVariant.available_qty <= 0}
                  className="w-full rounded-full bg-[#ffd814] hover:bg-[#f7ca00] py-2 text-xs font-bold text-slate-900 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <ShoppingCart className="h-4 w-4" />
                  {adding ? 'Adding...' : 'Add to Cart'}
                </button>
                <Link
                  href={`/products/${data.slug}`}
                  onClick={onClose}
                  className="block text-center text-xs font-semibold text-indigo-600 hover:underline"
                >
                  View Full Product Page →
                </Link>
                <p className="flex items-center justify-center gap-1 text-[11px] text-slate-400">
                  <ShieldCheck className="h-3.5 w-3.5" /> 15-min atomic reservation
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
