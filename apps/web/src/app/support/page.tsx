'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch } from '@/lib/api';
import { RootState } from '@/store';
import { RoleGuard } from '@/components/RoleGuard';
import { useToast } from '@/components/Providers';

export default function SupportDashboardPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const qc = useQueryClient();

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

  const updateReturn = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      await apiFetch(`/support/returns/${id}`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      toast(`Return ${status}`);
      qc.invalidateQueries({ queryKey: ['support-returns'] });
    } catch (err: any) {
      toast(err.message || 'Action failed', 'error');
    }
  };

  return (
    <RoleGuard allowedRoles={['support_agent', 'admin']}>
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-8">
        <h1 className="text-2xl font-bold text-slate-900">Support &amp; Returns Desk</h1>
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-xl border bg-white p-6">
            <h2 className="font-semibold text-slate-900">Return Requests</h2>
            <div className="mt-4 space-y-3 text-sm">
              {(returns ?? []).length === 0 && (
                <p className="text-xs text-slate-500">No return requests yet.</p>
              )}
              {(returns ?? []).map((r) => (
                <div key={r.id} className="border-b pb-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{r.order_number} — {r.status}</p>
                    <p className="text-xs text-slate-500">{r.reason}</p>
                  </div>
                  {r.status === 'REQUESTED' && (
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => updateReturn(r.id, 'APPROVED')}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => updateReturn(r.id, 'REJECTED')}
                        className="rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-xl border bg-white p-6">
            <h2 className="font-semibold text-slate-900">Open Disputes</h2>
            <div className="mt-4 space-y-3 text-sm">
              {(disputes ?? []).length === 0 && (
                <p className="text-xs text-slate-500">No open disputes.</p>
              )}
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
