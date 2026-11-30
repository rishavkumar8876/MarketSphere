'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Star, SlidersHorizontal } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { ProductVisual } from '@/components/ProductVisual';

interface ProductItem {
  id: string;
  title: string;
  slug: string;
  brand: string | null;
  seller_name: string;
  category_name: string | null;
  category_slug: string | null;
  min_price_cents: string | null;
  available_qty: number;
}

function CatalogContent() {
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setQ(searchParams.get('q') ?? '');
    setCategory(searchParams.get('category') ?? '');
    setSort(searchParams.get('sort') ?? 'newest');
    setPage(1);
  }, [searchParams]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['products', q, category, sort, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        sort,
        page: String(page),
        limit: '12',
      });
      if (q) qs.set('q', q);
      if (category) qs.set('category', category);
      return apiFetch<{
        items: ProductItem[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/products?${qs.toString()}`);
    },
  });

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <div className="grid gap-6 lg:grid-cols-4">
        {/* Left Filter Sidebar (Amazon/Flipkart style) */}
        <aside className="rounded-xl bg-white p-5 border border-slate-200 h-fit space-y-6">
          <div className="flex items-center gap-2 font-bold text-slate-900 border-b pb-3">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <span>Filters</span>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Search
            </h2>
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Keyword or brand..."
              className="w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Category
            </h2>
            <div className="space-y-1.5 text-sm">
              {[
                { label: 'All Categories', slug: '' },
                { label: 'Electronics', slug: 'electronics' },
                { label: 'Home & Living', slug: 'home-living' },
                { label: 'Accessories', slug: 'accessories' },
              ].map((cat) => (
                <button
                  key={cat.slug}
                  onClick={() => {
                    setCategory(cat.slug);
                    setPage(1);
                  }}
                  className={`block w-full text-left px-2.5 py-1.5 rounded-md transition ${
                    category === cat.slug
                      ? 'bg-amber-50 text-amber-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Sort By
            </h2>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            >
              <option value="newest">Featured / Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </aside>

        {/* Right Product Results Grid */}
        <section className="lg:col-span-3 space-y-4">
          <div className="rounded-xl bg-white px-5 py-3.5 border border-slate-200 flex items-center justify-between text-sm">
            <span className="text-slate-600">
              {data ? `${data.pagination.total} results` : 'Searching catalog...'}
              {category ? ` in "${category}"` : ''}
            </span>
          </div>

          {isLoading && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-72 rounded-xl bg-white border animate-pulse" />
              ))}
            </div>
          )}

          {isError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
              Failed to load catalog. Please ensure the API server is running.
            </div>
          )}

          {data && data.items.length === 0 && (
            <div className="rounded-xl border bg-white p-12 text-center text-sm text-slate-500">
              No products matched your filters. Try clearing your search or category.
            </div>
          )}

          {data && data.items.length > 0 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((p) => (
                  <Link
                    key={p.id}
                    href={`/products/${p.slug}`}
                    className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md hover:border-amber-400 transition flex flex-col justify-between"
                  >
                    <div>
                      <ProductVisual slug={p.slug} categorySlug={p.category_slug} />
                      <div className="mt-3">
                        <span className="text-[11px] font-semibold uppercase text-indigo-600">
                          {p.category_name || 'General'}
                        </span>
                        <h2 className="mt-1 font-semibold text-slate-900 group-hover:text-indigo-700 line-clamp-2 text-sm">
                          {p.title}
                        </h2>
                        <div className="mt-1.5 flex items-center gap-1 text-amber-500">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star key={s} className="h-3.5 w-3.5 fill-current" />
                          ))}
                          <span className="text-xs text-slate-500 ml-1">4.8</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">Sold by {p.seller_name}</p>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-slate-900">
                          {p.min_price_cents ? formatMoney(p.min_price_cents) : 'N/A'}
                        </span>
                        <span
                          className={`text-xs font-semibold ${
                            p.available_qty > 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {p.available_qty > 0 ? `${p.available_qty} in stock` : 'Out of stock'}
                        </span>
                      </div>
                      <span className="mt-2 block w-full text-center rounded-md bg-[#ffd814] group-hover:bg-[#f7ca00] py-1.5 text-xs font-bold text-slate-900 transition">
                        See Buying Options
                      </span>
                    </div>
                  </Link>
                ))}
              </div>

              <div className="pt-4 flex items-center justify-center gap-4 text-sm">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-md border bg-white px-4 py-1.5 font-medium disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-slate-600">
                  Page {data.pagination.page} of {Math.max(1, data.pagination.totalPages)}
                </span>
                <button
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md border bg-white px-4 py-1.5 font-medium disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm text-slate-500">Loading catalog...</div>}>
      <CatalogContent />
    </Suspense>
  );
}
