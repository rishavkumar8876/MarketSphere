'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, formatMoney } from '@/lib/api';

interface ProductItem {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  seller_name: string;
  category_name: string | null;
  min_price_cents: string | null;
  available_qty: number;
}

export default function ProductsPage() {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['products', q, sort, page],
    queryFn: () =>
      apiFetch<{
        items: ProductItem[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/products?q=${encodeURIComponent(q)}&sort=${sort}&page=${page}&limit=12`),
  });

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Marketplace Catalog</h1>
        <div className="flex flex-wrap gap-3">
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search products or brands..."
            className="rounded-md border bg-white px-3 py-2 text-sm w-64"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {isLoading && <p className="mt-8 text-sm text-slate-500">Loading products...</p>}
      {isError && (
        <div className="mt-8 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Failed to load catalog. Ensure the API server is running.
        </div>
      )}

      {data && data.items.length === 0 && (
        <div className="mt-8 rounded-lg border bg-white p-10 text-center text-sm text-slate-500">
          No products matched your search.
        </div>
      )}

      {data && data.items.length > 0 && (
        <>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((p) => (
              <Link
                key={p.id}
                href={`/products/${p.slug}`}
                className="rounded-xl border bg-white p-5 shadow-sm hover:border-indigo-300 transition flex flex-col justify-between"
              >
                <div>
                  <span className="text-xs font-medium text-indigo-600">
                    {p.category_name || 'General'}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">{p.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">Sold by {p.seller_name}</p>
                </div>
                <div className="mt-4 flex items-center justify-between pt-3 border-t">
                  <span className="text-base font-bold text-slate-900">
                    {p.min_price_cents ? formatMoney(p.min_price_cents) : 'N/A'}
                  </span>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      p.available_qty > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {p.available_qty > 0 ? `${p.available_qty} in stock` : 'Out of stock'}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex items-center justify-center gap-4 text-sm">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {data.pagination.page} of {Math.max(1, data.pagination.totalPages)}
            </span>
            <button
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}
    </main>
  );
}
