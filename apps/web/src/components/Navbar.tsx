'use client';

import Link from 'next/link';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '@/store';
import { clearCredentials } from '@/store/authSlice';
import { apiFetch } from '@/lib/api';

export function Navbar() {
  const { user } = useSelector((s: RootState) => s.auth);
  const dispatch = useDispatch();

  const handleLogout = async () => {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    dispatch(clearCredentials());
  };

  return (
    <header className="border-b bg-white sticky top-0 z-40">
      <div className="mx-auto max-w-7xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="text-xl font-bold tracking-tight text-indigo-600">
          MarketSphere
        </Link>
        <nav className="flex flex-wrap items-center gap-5 text-sm font-medium text-slate-600">
          <Link href="/products" className="hover:text-slate-900">Catalog</Link>
          <Link href="/cart" className="hover:text-slate-900">Cart</Link>
          <Link href="/orders" className="hover:text-slate-900">Orders</Link>
          <Link href="/seller" className="hover:text-slate-900">Seller Portal</Link>
          <Link href="/warehouse" className="hover:text-slate-900">Warehouse</Link>
          <Link href="/support" className="hover:text-slate-900">Support</Link>
          <Link href="/admin" className="hover:text-slate-900">Admin</Link>
        </nav>
        <div className="flex items-center gap-3 text-sm">
          {user ? (
            <>
              <span className="text-slate-600 hidden sm:inline">{user.email}</span>
              <button
                onClick={handleLogout}
                className="rounded-md border px-3 py-1.5 text-slate-700 hover:bg-slate-100"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-slate-700 hover:text-slate-900 font-medium">
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-white font-medium hover:bg-indigo-700"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
