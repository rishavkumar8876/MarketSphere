'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Search, ShoppingCart, Package, ChevronDown, Store } from 'lucide-react';
import { RootState } from '@/store';
import { clearCredentials } from '@/store/authSlice';
import { apiFetch } from '@/lib/api';

export function Navbar() {
  const { user, accessToken } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { data: suggestionsData } = useQuery({
    queryKey: ['nav-search', searchQuery, category],
    enabled: searchQuery.trim().length >= 2,
    queryFn: () => {
      const qs = new URLSearchParams({ q: searchQuery.trim(), limit: '5' });
      if (category) qs.set('category', category);
      return apiFetch<{ items: { id: string; title: string; slug: string; min_price_cents: string | null }[] }>(
        `/products?${qs.toString()}`
      );
    },
  });

  const { data: cartData } = useQuery({
    queryKey: ['cart'],
    enabled: !!accessToken,
    queryFn: () => apiFetch<{ items: { qty: number }[] }>('/cart', { token: accessToken }),
  });

  const cartCount = (cartData?.items ?? []).reduce((sum, i) => sum + i.qty, 0);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (category) params.set('category', category);
    router.push(`/products${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    dispatch(clearCredentials());
  };

  return (
    <header className="sticky top-0 z-40 shadow-md">
      {/* Main Amazon/Flipkart-style Top Bar */}
      <div className="bg-[#131921] text-white">
        <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2.5 flex flex-wrap items-center gap-3 sm:gap-5">
          {/* Logo */}
          <Link
            href="/"
            className="flex items-center gap-1.5 px-2 py-1 rounded border border-transparent hover:border-white/60 transition"
          >
            <Store className="h-6 w-6 text-[#febd69]" />
            <span className="text-xl font-extrabold tracking-tight">
              Market<span className="text-[#febd69]">Sphere</span>
            </span>
          </Link>

          {/* Delivery Location */}
          <div className="hidden lg:flex items-center gap-1.5 text-xs px-2 py-1 rounded border border-transparent hover:border-white/60 cursor-pointer">
            <MapPin className="h-4 w-4 text-slate-300" />
            <div>
              <p className="text-slate-300 leading-none">Deliver to</p>
              <p className="font-bold text-white leading-tight">New York 10001</p>
            </div>
          </div>

          {/* Central Search Bar with Live Autocomplete */}
          <div className="flex-1 min-w-[220px] relative">
            <form onSubmit={(e) => { setShowSuggestions(false); handleSearch(e); }} className="flex h-10 rounded-md overflow-hidden shadow-sm focus-within:ring-2 focus-within:ring-[#febd69]">
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="hidden sm:block bg-slate-100 text-slate-700 text-xs font-medium px-2.5 border-r border-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="">All</option>
                <option value="electronics">Electronics</option>
                <option value="home-living">Home &amp; Living</option>
                <option value="accessories">Accessories</option>
              </select>
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Search MarketSphere for headphones, keyboards, coffee sets..."
                className="flex-1 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="bg-[#febd69] hover:bg-[#f3a847] text-slate-900 px-4 flex items-center justify-center transition"
              >
                <Search className="h-5 w-5" />
              </button>
            </form>

            {showSuggestions && searchQuery.trim().length >= 2 && (suggestionsData?.items?.length ?? 0) > 0 && (
              <div className="absolute left-0 right-0 top-11 z-50 rounded-lg bg-white border border-slate-200 shadow-xl overflow-hidden text-slate-900">
                {suggestionsData!.items.map((item) => (
                  <Link
                    key={item.id}
                    href={`/products/${item.slug}`}
                    onClick={() => setShowSuggestions(false)}
                    className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-amber-50 border-b last:border-b-0"
                  >
                    <span className="font-medium truncate">{item.title}</span>
                    <span className="text-xs font-bold text-indigo-600 ml-3 shrink-0">
                      {item.min_price_cents ? `$${(Number(item.min_price_cents) / 100).toFixed(2)}` : ''}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Account & Auth */}
          <div className="flex items-center gap-2 sm:gap-4 text-xs">
            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden md:block text-left px-2 py-1">
                  <p className="text-slate-300 leading-none">Hello, {user.fullName.split(' ')[0]}</p>
                  <p className="font-bold text-white flex items-center gap-0.5 leading-tight">
                    Account <ChevronDown className="h-3 w-3" />
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="rounded border border-slate-600 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-white hover:text-white transition"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="px-2 py-1 rounded border border-transparent hover:border-white/60 transition"
              >
                <p className="text-slate-300 leading-none">Hello, Sign in</p>
                <p className="font-bold text-white leading-tight">Account &amp; Lists</p>
              </Link>
            )}

            {/* Returns & Orders */}
            <Link
              href="/orders"
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded border border-transparent hover:border-white/60 transition"
            >
              <Package className="h-4 w-4 text-slate-300" />
              <div>
                <p className="text-slate-300 leading-none">Returns</p>
                <p className="font-bold text-white leading-tight">&amp; Orders</p>
              </div>
            </Link>

            {/* Cart with Badge */}
            <Link
              href="/cart"
              className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-transparent hover:border-white/60 transition"
            >
              <div className="relative">
                <ShoppingCart className="h-6 w-6 text-white" />
                <span className="absolute -top-2 -right-2 min-w-[18px] h-[18px] rounded-full bg-[#febd69] text-slate-900 text-[11px] font-extrabold flex items-center justify-center px-1">
                  {cartCount}
                </span>
              </div>
              <span className="font-bold text-sm hidden sm:inline">Cart</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Secondary Category & Portal Strip */}
      <div className="bg-[#232f3e] text-slate-100 text-xs sm:text-sm">
        <div className="mx-auto max-w-7xl px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-3">
          <nav className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/products" className="hover:text-[#febd69] transition">
              All Products
            </Link>
            <Link href="/products?category=electronics" className="hover:text-[#febd69] transition">
              Electronics
            </Link>
            <Link href="/products?category=home-living" className="hover:text-[#febd69] transition">
              Home &amp; Living
            </Link>
            <Link href="/products?category=accessories" className="hover:text-[#febd69] transition">
              Accessories
            </Link>
            <Link href="/products?sort=price_asc" className="text-[#febd69] font-semibold hover:underline">
              Today&apos;s Deals
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
            <Link href="/seller" className="hover:text-white transition">Seller Central</Link>
            <span>·</span>
            <Link href="/warehouse" className="hover:text-white transition">Warehouse</Link>
            <span>·</span>
            <Link href="/support" className="hover:text-white transition">Support</Link>
            <span>·</span>
            <Link href="/admin" className="hover:text-white transition">Admin</Link>
          </div>
        </div>
      </div>
    </header>
  );
}
