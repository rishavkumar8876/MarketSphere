'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { Trash2, Plus, Minus, ShieldCheck } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { useToast } from '@/components/Providers';

interface CartData {
  cartId: string;
  appliedCouponCode: string | null;
  subtotalCents: number;
  items: {
    id: string;
    qty: number;
    sku: string;
    product_title: string;
    variant_title: string;
    price_cents: string;
    seller_name: string;
  }[];
}

export default function CartPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const router = useRouter();
  const qc = useQueryClient();
  const [coupon, setCoupon] = useState('');
  const [address, setAddress] = useState({
    line1: '123 Market St',
    city: 'New York',
    state: 'NY',
    postalCode: '10001',
    country: 'US',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['cart'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<CartData>('/cart', { token: accessToken }),
  });

  if (!accessToken) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-xl bg-white p-10 border border-slate-200 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Your MarketSphere Cart</h1>
          <p className="mt-2 text-sm text-slate-600">Sign in to view your saved items and checkout.</p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-full bg-[#ffd814] hover:bg-[#f7ca00] px-6 py-2.5 text-sm font-bold text-slate-900"
          >
            Sign In to Your Account
          </Link>
        </div>
      </main>
    );
  }

  const updateQty = async (itemId: string, nextQty: number) => {
    if (nextQty < 1) return removeItem(itemId);
    try {
      await apiFetch(`/cart/items/${itemId}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ qty: nextQty }),
      });
      qc.invalidateQueries({ queryKey: ['cart'] });
    } catch (err: any) {
      toast(err.message || 'Could not update quantity', 'error');
    }
  };

  const removeItem = async (itemId: string) => {
    try {
      await apiFetch(`/cart/items/${itemId}`, { method: 'DELETE', token: accessToken });
      qc.invalidateQueries({ queryKey: ['cart'] });
      toast('Removed from cart');
    } catch (err: any) {
      toast(err.message || 'Could not remove item', 'error');
    }
  };

  const handleApplyCoupon = async (codeOverride?: string) => {
    try {
      await apiFetch('/cart/apply-coupon', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ code: codeOverride ?? coupon }),
      });
      toast('Coupon applied');
      qc.invalidateQueries({ queryKey: ['cart'] });
    } catch (err: any) {
      toast(err.message || 'Invalid coupon', 'error');
    }
  };

  const handleCheckout = async () => {
    try {
      const idempotencyKey = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await apiFetch('/checkout', {
        method: 'POST',
        token: accessToken,
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ shippingAddress: address, idempotencyKey }),
      });
      toast('Order placed & inventory reserved!');
      qc.invalidateQueries({ queryKey: ['cart'] });
      router.push('/orders');
    } catch (err: any) {
      toast(err.message || 'Checkout failed', 'error');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Shopping Cart</h1>
      {isLoading && <p className="text-sm text-slate-500">Loading cart...</p>}
      {data && data.items.length === 0 && (
        <div className="rounded-xl border bg-white p-12 text-center">
          <p className="text-slate-600 text-sm">Your MarketSphere Cart is empty.</p>
          <Link
            href="/products"
            className="mt-4 inline-block rounded-full bg-[#ffd814] px-6 py-2 text-sm font-bold text-slate-900"
          >
            Continue Shopping
          </Link>
        </div>
      )}
      {data && data.items.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            {data.items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm"
              >
                <div>
                  <h2 className="font-bold text-slate-900">{item.product_title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.variant_title} · SKU: {item.sku} · Sold by {item.seller_name}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      aria-label="Decrease quantity"
                      onClick={() => updateQty(item.id, item.qty - 1)}
                      className="rounded border p-1 hover:bg-slate-100"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2 text-sm font-semibold">{item.qty}</span>
                    <button
                      aria-label="Increase quantity"
                      onClick={() => updateQty(item.id, item.qty + 1)}
                      className="rounded border p-1 hover:bg-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => removeItem(item.id)}
                      className="ml-3 flex items-center gap-1 text-xs text-rose-600 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
                <span className="text-lg font-extrabold text-slate-900">
                  {formatMoney(Number(item.price_cents) * item.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 h-fit">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Your order qualifies for atomic 15-min stock reservation.</span>
            </div>

            <div className="flex justify-between text-base">
              <span className="text-slate-700">Subtotal ({data.items.reduce((s, i) => s + i.qty, 0)} items):</span>
              <span className="font-extrabold text-slate-900">{formatMoney(data.subtotalCents)}</span>
            </div>

            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value)}
                  placeholder="Promo code"
                  className="flex-1 rounded-md border px-2.5 py-1.5 text-sm"
                />
                <button
                  onClick={() => handleApplyCoupon()}
                  className="rounded-md border px-3 py-1.5 text-sm font-semibold hover:bg-slate-50"
                >
                  Apply
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCoupon('WELCOME10');
                  handleApplyCoupon('WELCOME10');
                }}
                className="text-xs text-indigo-600 hover:underline"
              >
                Use WELCOME10 for 10% off
              </button>
              {data.appliedCouponCode && (
                <p className="text-xs font-semibold text-emerald-700">
                  Applied coupon: {data.appliedCouponCode}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t text-sm">
              <p className="text-xs font-bold uppercase text-slate-500">Shipping Address</p>
              <input
                value={address.line1}
                onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                placeholder="Street address"
                className="w-full rounded-md border px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={address.city}
                  onChange={(e) => setAddress({ ...address, city: e.target.value })}
                  placeholder="City"
                  className="rounded-md border px-2.5 py-1.5"
                />
                <input
                  value={address.postalCode}
                  onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                  placeholder="Postal Code"
                  className="rounded-md border px-2.5 py-1.5"
                />
              </div>
            </div>

            <button
              onClick={handleCheckout}
              className="w-full rounded-full bg-[#ffd814] hover:bg-[#f7ca00] py-2.5 text-sm font-bold text-slate-900 shadow-sm transition"
            >
              Proceed to Checkout
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
