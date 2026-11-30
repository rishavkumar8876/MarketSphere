'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { CheckCircle2, Clock } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';

interface OrderSummary {
  id: string;
  order_number: string;
  status: string;
  total_cents: string;
  created_at: string;
}

const STEPS = ['RESERVED', 'PAID', 'SHIPPED', 'DELIVERED'];

export default function OrdersPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const { data, isLoading } = useQuery({
    queryKey: ['orders'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<OrderSummary[]>('/orders', { token: accessToken }),
  });

  if (!accessToken) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="rounded-xl bg-white p-10 border border-slate-200 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">Your Orders</h1>
          <p className="mt-2 text-sm text-slate-600">Sign in to track your shipments and returns.</p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-full bg-[#ffd814] px-6 py-2.5 text-sm font-bold text-slate-900"
          >
            Sign In
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Your Orders</h1>
      {isLoading && <p className="text-sm text-slate-500">Loading orders...</p>}
      {data && data.length === 0 && (
        <div className="rounded-xl border bg-white p-12 text-center text-sm text-slate-500">
          You have not placed any orders yet.
        </div>
      )}
      {data && data.length > 0 && (
        <div className="space-y-4">
          {data.map((o) => {
            const stepIdx = STEPS.indexOf(o.status);
            return (
              <div key={o.id} className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                <div className="bg-slate-50 px-5 py-3 border-b flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
                  <div className="flex gap-6">
                    <div>
                      <p className="uppercase font-semibold">Order Placed</p>
                      <p className="text-slate-900 font-medium">{new Date(o.created_at).toLocaleDateString()}</p>
                    </div>
                    <div>
                      <p className="uppercase font-semibold">Total</p>
                      <p className="text-slate-900 font-bold">{formatMoney(o.total_cents)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="uppercase font-semibold">Order #</p>
                    <p className="font-mono text-slate-900">{o.order_number}</p>
                  </div>
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between mb-4">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                      {o.status === 'DELIVERED' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {o.status}
                    </span>
                  </div>

                  {o.status !== 'CANCELLED' && o.status !== 'REFUNDED' && (
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                      {STEPS.map((st, idx) => (
                        <div key={st} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              stepIdx >= idx ? 'bg-emerald-500' : 'bg-slate-200'
                            }`}
                          />
                          <span className={stepIdx >= idx ? 'font-bold text-emerald-700' : 'text-slate-400'}>
                            {st}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
