'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { Heart, Eye, Star, ShoppingCart, Check } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { useToast } from '@/components/Providers';
import { ProductVisual } from '@/components/ProductVisual';

export interface StorefrontProduct {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  seller_name: string;
  category_name: string | null;
  category_slug: string | null;
  image_url?: string | null;
  min_price_cents: string | null;
  available_qty: number;
}

export function ProductCard({
  product,
  onQuickView,
}: {
  product: StorefrontProduct;
  onQuickView: (slug: string) => void;
}) {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const qc = useQueryClient();
  const [wishlisted, setWishlisted] = useState(false);
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!accessToken) {
      toast('Sign in to add items to your cart', 'error');
      return;
    }
    setAdding(true);
    try {
      const detail = await apiFetch<{ variants: { id: string; available_qty: number }[] }>(
        `/products/${product.slug}`
      );
      const v = detail.variants.find((x) => x.available_qty > 0) ?? detail.variants[0];
      if (!v || v.available_qty <= 0) {
        toast('Item is out of stock', 'error');
        return;
      }
      await apiFetch('/cart/items', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ variantId: v.id, qty: 1 }),
      });
      qc.invalidateQueries({ queryKey: ['cart'] });
      setAdded(true);
      toast(`${product.title} added to cart`);
      setTimeout(() => setAdded(false), 1800);
    } catch (err: any) {
      toast(err.message || 'Failed to add to cart', 'error');
    } finally {
      setAdding(false);
    }
  };

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setWishlisted((w) => {
      const next = !w;
      toast(next ? 'Saved to Wishlist' : 'Removed from Wishlist');
      return next;
    });
  };

  return (
    <div className="group relative rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-lg hover:border-amber-400 transition flex flex-col justify-between">
      {/* Wishlist & Quick View Floating Actions */}
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          aria-label="Save to wishlist"
          onClick={toggleWishlist}
          className={`rounded-full p-1.5 shadow-sm border transition ${
            wishlisted
              ? 'bg-rose-50 border-rose-200 text-rose-600'
              : 'bg-white/90 border-slate-200 text-slate-400 hover:text-rose-500'
          }`}
        >
          <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          aria-label="Quick view"
          onClick={() => onQuickView(product.slug)}
          className="rounded-full p-1.5 bg-white/90 border border-slate-200 text-slate-500 hover:text-indigo-600 shadow-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition"
        >
          <Eye className="h-4 w-4" />
        </button>
      </div>

      <Link href={`/products/${product.slug}`} className="block">
        <ProductVisual
          slug={product.slug}
          imageUrl={product.image_url}
          categorySlug={product.category_slug}
          title={product.title}
        />
        <div className="mt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600">
            {product.category_name || 'Marketplace'}
          </span>
          <h3 className="mt-1 font-semibold text-slate-900 group-hover:text-indigo-700 line-clamp-2 text-sm min-h-[40px]">
            {product.title}
          </h3>
          <div className="mt-1 flex items-center gap-1 text-amber-500">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star key={s} className="h-3.5 w-3.5 fill-current" />
            ))}
            <span className="text-xs text-slate-500 ml-1">(4.8)</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">by {product.seller_name}</p>
        </div>
      </Link>

      <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-lg font-extrabold text-slate-900">
            {product.min_price_cents ? formatMoney(product.min_price_cents) : 'N/A'}
          </span>
          {product.available_qty === 1 ? (
            <span className="text-[11px] font-bold text-rose-600">Only 1 left!</span>
          ) : product.available_qty > 0 ? (
            <span className="text-[11px] font-semibold text-emerald-700">In Stock</span>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400">Out of Stock</span>
          )}
        </div>

        <button
          type="button"
          onClick={handleQuickAdd}
          disabled={adding || product.available_qty <= 0}
          className={`w-full rounded-full py-2 text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            added
              ? 'bg-emerald-600 text-white'
              : 'bg-[#ffd814] hover:bg-[#f7ca00] text-slate-900 disabled:opacity-50'
          }`}
        >
          {added ? (
            <>
              <Check className="h-3.5 w-3.5" /> Added to Cart
            </>
          ) : (
            <>
              <ShoppingCart className="h-3.5 w-3.5" /> {adding ? 'Adding...' : 'Add to Cart'}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
