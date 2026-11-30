'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import { apiFetch } from '@/lib/api';
import { RootState } from '@/store';
import { RoleGuard } from '@/components/RoleGuard';
import { useToast } from '@/components/Providers';

export default function WarehouseDashboardPage() {
  const { accessToken } = useSelector((s: RootState) => s.auth);
  const toast = useToast();
  const qc = useQueryClient();

  const { data: inventory } = useQuery({
    queryKey: ['warehouse-inventory'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<any[]>('/warehouse/inventory', { token: accessToken }),
  });

  const handleExpireSweep = async () => {
    try {
      const res = await apiFetch<{ expiredOrdersCount: number }>('/warehouse/reservations/expire-sweep', {
        method: 'POST',
        token: accessToken,
      });
      toast(`Released ${res.expiredOrdersCount} expired reservation(s)`);
      qc.invalidateQueries({ queryKey: ['warehouse-inventory'] });
    } catch (err: any) {
      toast(err.message || 'Sweep failed', 'error');
    }
  };

  return (
    <RoleGuard allowedRoles={['warehouse_operator', 'admin']}>
      <main className="mx-auto max-w-6xl px-4 py-10 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Warehouse Operations</h1>
          <button
            onClick={handleExpireSweep}
            className="rounded-md bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            Run Reservation Expiry Sweep
          </button>
        </div>

        <div className="rounded-xl border bg-white overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="p-3">SKU</th>
                <th className="p-3">Product</th>
                <th className="p-3">Warehouse</th>
                <th className="p-3">On Hand</th>
                <th className="p-3">Reserved</th>
                <th className="p-3">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(inventory ?? []).map((row) => (
                <tr key={row.id}>
                  <td className="p-3 font-mono text-xs">{row.sku}</td>
                  <td className="p-3">{row.product_title}</td>
                  <td className="p-3">{row.warehouse_code}</td>
                  <td className="p-3">{row.on_hand_qty}</td>
                  <td className="p-3 text-amber-700">{row.reserved_qty}</td>
                  <td className="p-3 font-semibold text-emerald-700">{row.available_qty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </RoleGuard>
  );
}
