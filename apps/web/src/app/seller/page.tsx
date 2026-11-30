'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { RoleGuard } from '@/components/RoleGuard';
import { useToast } from '@/components/Providers';

export default function SellerDashboardPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  const { data: products } = useQuery({
    queryKey: ['seller-products'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any[]>('/seller/products', { token: accessToken }),
  });

  const { data: analytics } = useQuery({
    queryKey: ['seller-analytics'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any>('/sellers/me/analytics', { token: accessToken }),
  });

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/seller/products', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ title, description, status: 'ACTIVE' }),
      });
      toast('Product created');
      setTitle('');
      setDescription('');
      qc.invalidateQueries({ queryKey: ['seller-products'] });
    } catch (err: any) {
      toast(err.message || 'Failed to create product', 'error');
    }
  };

  return (
    <RoleGuard allowedRoles={['seller']}>
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-8">
        <h1 className="text-2xl font-bold text-slate-900">Seller Dashboard</h1>

        {analytics && (
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Total Orders</p>
              <p className="mt-1 text-2xl font-bold">{analytics.total_orders}</p>
            </div>
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Gross Revenue</p>
              <p className="mt-1 text-2xl font-bold">{formatMoney(analytics.gross_revenue_cents)}</p>
            </div>
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Net Earnings</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {formatMoney(analytics.net_earnings_cents)}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleCreateProduct} className="rounded-xl border bg-white p-6 space-y-4">
          <h2 className="font-semibold text-slate-900">Add New Product</h2>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Product title"
            required
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Product description"
            required
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <button className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
            Create Product
          </button>
        </form>

        <section className="rounded-xl border bg-white p-6">
          <h2 className="font-semibold text-slate-900">Your Products</h2>
          <div className="mt-4 divide-y">
            {(products ?? []).map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between text-sm">
                <div>
                  <p className="font-medium text-slate-900">{p.title}</p>
                  <p className="text-xs text-slate-500">{p.variant_count} variants</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </RoleGuard>
  );
}
