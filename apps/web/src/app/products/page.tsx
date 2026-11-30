'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ProductCard, StorefrontProduct } from '@/components/ProductCard';
import { QuickViewModal } from '@/components/QuickViewModal';

function CatalogContent() {
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? '');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'newest');
  const [priceRange, setPriceRange] = useState<'all' | 'under75' | '75to150' | 'over150'>('all');
  const [page, setPage] = useState(1);
  const [quickViewSlug, setQuickViewSlug] = useState<string | null>(null);

  useEffect(() => {
    setQ(searchParams.get('q') ?? '');
    setCategory(searchParams.get('category') ?? '');
    setSort(searchParams.get('sort') ?? 'newest');
    setPage(1);
  }, [searchParams]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['products', q, category, sort, priceRange, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        sort,
        page: String(page),
        limit: '12',
      });
      if (q) qs.set('q', q);
      if (category) qs.set('category', category);
      if (priceRange === 'under75') qs.set('maxPrice', '7500');
      if (priceRange === '75to150') {
        qs.set('minPrice', '7500');
        qs.set('maxPrice', '15000');
      }
      if (priceRange === 'over150') qs.set('minPrice', '15000');
      return apiFetch<{
        items: StorefrontProduct[];
        pagination: { page: number; totalPages: number; total: number };
      }>(`/products?${qs.toString()}`);
    },
  });

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <div className="grid gap-6 lg:grid-cols-4">
        {/* Left Filter Sidebar */}
        <aside className="rounded-xl bg-white p-5 border border-slate-200 h-fit space-y-6">
          <div className="flex items-center justify-between font-bold text-slate-900 border-b pb-3">
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-indigo-600" /> Filters
            </span>
            {(q || category || priceRange !== 'all') && (
              <button
                onClick={() => {
                  setQ('');
                  setCategory('');
                  setPriceRange('all');
                  setPage(1);
                }}
                className="text-xs font-medium text-indigo-600 hover:underline"
              >
                Clear all
              </button>
            )}
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Search</h2>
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
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Category</h2>
            <div className="space-y-1 text-sm">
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
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Price</h2>
            <div className="space-y-1 text-sm">
              {[
                { label: 'Any Price', id: 'all' },
                { label: 'Under $75', id: 'under75' },
                { label: '$75 to $150', id: '75to150' },
                { label: '$150 & Above', id: 'over150' },
              ].map((pr) => (
                <button
                  key={pr.id}
                  onClick={() => {
                    setPriceRange(pr.id as any);
                    setPage(1);
                  }}
                  className={`block w-full text-left px-2.5 py-1.5 rounded-md transition ${
                    priceRange === pr.id
                      ? 'bg-amber-50 text-amber-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Sort By</h2>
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
          <div className="rounded-xl bg-white px-5 py-3.5 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-slate-600">
              {data ? `${data.pagination.total} results` : 'Searching catalog...'}
            </span>
            <div className="flex flex-wrap gap-2">
              {category && (
                <button
                  onClick={() => setCategory('')}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-medium text-amber-800"
                >
                  {category} <X className="h-3 w-3" />
                </button>
              )}
              {q && (
                <button
                  onClick={() => setQ('')}
                  className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-medium text-indigo-800"
                >
                  &ldquo;{q}&rdquo; <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {isLoading && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 rounded-xl bg-white border animate-pulse" />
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
                  <ProductCard
                    key={p.id}
                    product={p}
                    onQuickView={(slug) => setQuickViewSlug(slug)}
                  />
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

      {quickViewSlug && (
        <QuickViewModal slug={quickViewSlug} onClose={() => setQuickViewSlug(null)} />
      )}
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
