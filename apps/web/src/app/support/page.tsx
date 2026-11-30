'use client';

import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch } from '@/lib/api';
import { RootState } from '@/store';
import { RoleGuard } from '@/components/RoleGuard';

export default function SupportDashboardPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);

  const { data: returns } = useQuery({
    queryKey: ['support-returns'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any[]>('/support/returns', { token: accessToken }),
  });

  const { data: disputes } = useQuery({
    queryKey: ['support-disputes'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any[]>('/support/disputes', { token: accessToken }),
  });

  return (
    <RoleGuard allowedRoles={['support_agent', 'admin']}>
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-8">
        <h1 className="text-2xl font-bold text-slate-900">Support &amp; Returns Desk</h1>
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border bg-white p-6">
            <h2 className="font-semibold text-slate-900">Return Requests</h2>
            <div className="mt-4 space-y-3 text-sm">
              {(returns ?? []).map((r) => (
                <div key={r.id} className="border-b pb-2">
                  <p className="font-medium">{r.order_number} — {r.status}</p>
                  <p className="text-xs text-slate-500">{r.reason}</p>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-xl border bg-white p-6">
            <h2 className="font-semibold text-slate-900">Open Disputes</h2>
            <div className="mt-4 space-y-3 text-sm">
              {(disputes ?? []).map((d) => (
                <div key={d.id} className="border-b pb-2">
                  <p className="font-medium">{d.subject} ({d.status})</p>
                  <p className="text-xs text-slate-500">{d.order_number}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
    </RoleGuard>
  );
}
