'use client';

import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';

interface OrderSummary {
  id: string;
  order_number: string;
  status: string;
  total_cents: string;
  created_at: string;
}

export default function OrdersPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const { data, isLoading } = useQuery({
    queryKey: ['orders'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<OrderSummary[]>('/orders', { token: accessToken }),
  });

  if (!accessToken) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-600">
        Please sign in to view your order history.
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">Your Orders</h1>
      {isLoading && <p className="mt-4 text-sm text-slate-500">Loading orders...</p>}
      {data && data.length === 0 && (
        <p className="mt-6 rounded-lg border bg-white p-8 text-center text-sm text-slate-500">
          You have not placed any orders yet.
        </p>
      )}
      {data && data.length > 0 && (
        <div className="mt-6 space-y-4">
          {data.map((o) => (
            <div key={o.id} className="rounded-lg border bg-white p-5 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{o.order_number}</p>
                <p className="text-xs text-slate-500">{new Date(o.created_at).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                  {o.status}
                </span>
                <span className="font-bold text-slate-900">{formatMoney(o.total_cents)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
