'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch, formatMoney } from '@/lib/api';
import { RootState } from '@/store';
import { RoleGuard } from '@/components/RoleGuard';
import { useToast } from '@/components/Providers';

export default function AdminDashboardPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const qc = useQueryClient();

  const { data: overview } = useQuery({
    queryKey: ['admin-overview'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any>('/admin/analytics/overview', { token: accessToken }),
  });

  const { data: sellers } = useQuery({
    queryKey: ['admin-sellers'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any[]>('/admin/sellers', { token: accessToken }),
  });

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiFetch(`/admin/sellers/${id}/status`, {
        method: 'PATCH',
        token: accessToken,
        body: JSON.stringify({ status }),
      });
      toast(`Seller updated to ${status}`);
      qc.invalidateQueries({ queryKey: ['admin-sellers'] });
    } catch (err: any) {
      toast(err.message || 'Failed to update seller', 'error');
    }
  };

  const runSettlement = async () => {
    try {
      const res = await apiFetch<any[]>('/admin/settlements/run', {
        method: 'POST',
        token: accessToken,
      });
      toast(`Processed ${res.length} seller settlement(s)`);
    } catch (err: any) {
      toast(err.message || 'Settlement failed', 'error');
    }
  };

  return (
    <RoleGuard allowedRoles={['admin']}>
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Marketplace Admin</h1>
          <button
            onClick={runSettlement}
            className="rounded-md bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-sm font-semibold text-white"
          >
            Run Seller Settlements
          </button>
        </div>
        {overview && (
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Total Orders</p>
              <p className="mt-1 text-2xl font-bold">{overview.total_orders}</p>
            </div>
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Platform GMV</p>
              <p className="mt-1 text-2xl font-bold">{formatMoney(overview.gmv_cents)}</p>
            </div>
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Approved Sellers</p>
              <p className="mt-1 text-2xl font-bold">{overview.total_sellers}</p>
            </div>
            <div className="rounded-xl border bg-white p-5">
              <p className="text-xs text-slate-500">Active Products</p>
              <p className="mt-1 text-2xl font-bold">{overview.active_products}</p>
            </div>
          </div>
        )}

        <section className="rounded-xl border bg-white p-6">
          <h2 className="font-semibold text-slate-900">Seller Management</h2>
          <div className="mt-4 divide-y text-sm">
            {(sellers ?? []).map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-900">{s.business_name}</p>
                  <p className="text-xs text-slate-500">
                    {s.email} · Commission {(s.commission_rate_bps / 100).toFixed(1)}% · {s.status}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateStatus(s.id, 'APPROVED')}
                    className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => updateStatus(s.id, 'SUSPENDED')}
                    className="rounded bg-rose-600 px-3 py-1 text-xs font-medium text-white"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </RoleGuard>
  );
}
