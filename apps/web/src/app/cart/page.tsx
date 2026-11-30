'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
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
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-600">
        Please sign in to view your cart and checkout.
      </main>
    );
  }

  const handleApplyCoupon = async () => {
    try {
      await apiFetch('/cart/apply-coupon', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ code: coupon }),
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
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Shopping Cart</h1>
      {isLoading && <p className="mt-4 text-sm text-slate-500">Loading cart...</p>}
      {data && data.items.length === 0 && (
        <p className="mt-6 rounded-lg border bg-white p-8 text-center text-sm text-slate-500">
          Your cart is empty.
        </p>
      )}
      {data && data.items.length > 0 && (
        <div className="mt-6 grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            {data.items.map((item) => (
              <div key={item.id} className="rounded-lg border bg-white p-4 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-slate-900">{item.product_title}</h2>
                  <p className="text-xs text-slate-500">
                    {item.variant_title} ({item.sku}) × {item.qty}
                  </p>
                </div>
                <span className="font-semibold text-slate-900">
                  {formatMoney(Number(item.price_cents) * item.qty)}
                </span>
              </div>
            ))}
          </div>

          <div className="rounded-xl border bg-white p-6 shadow-sm space-y-4 h-fit">
            <h2 className="font-semibold text-slate-900">Checkout Summary</h2>
            <p className="text-sm text-slate-600 flex justify-between">
              <span>Subtotal</span>
              <span className="font-semibold text-slate-900">{formatMoney(data.subtotalCents)}</span>
            </p>
            <div className="flex gap-2">
              <input
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Coupon (e.g. WELCOME10)"
                className="flex-1 rounded border px-2.5 py-1.5 text-sm"
              />
              <button
                onClick={handleApplyCoupon}
                className="rounded border px-3 py-1.5 text-sm font-medium hover:bg-slate-50"
              >
                Apply
              </button>
            </div>
            {data.appliedCouponCode && (
              <p className="text-xs text-emerald-600">Applied: {data.appliedCouponCode}</p>
            )}
            <div className="space-y-2 pt-2 border-t text-sm">
              <input
                value={address.line1}
                onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                placeholder="Street address"
                className="w-full rounded border px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={address.city}
                  onChange={(e) => setAddress({ ...address, city: e.target.value })}
                  placeholder="City"
                  className="rounded border px-2.5 py-1.5"
                />
                <input
                  value={address.postalCode}
                  onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
                  placeholder="Postal Code"
                  className="rounded border px-2.5 py-1.5"
                />
              </div>
            </div>
            <button
              onClick={handleCheckout}
              className="w-full rounded-md bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Reserve &amp; Checkout
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
