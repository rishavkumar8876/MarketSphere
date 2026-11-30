'use client';

import Link from 'next/link';

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-16 text-slate-300">
      <button
        onClick={scrollToTop}
        className="w-full bg-[#37475a] hover:bg-[#485769] py-3 text-xs font-semibold text-white transition"
      >
        Back to top
      </button>
      <div className="bg-[#232f3e] py-10 px-4">
        <div className="mx-auto max-w-6xl grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div>
            <h3 className="font-bold text-white text-sm mb-3">Shop MarketSphere</h3>
            <ul className="space-y-2">
              <li><Link href="/products" className="hover:underline">All Categories</Link></li>
              <li><Link href="/products?category=electronics" className="hover:underline">Electronics</Link></li>
              <li><Link href="/products?category=home-living" className="hover:underline">Home &amp; Living</Link></li>
              <li><Link href="/products?category=accessories" className="hover:underline">Accessories</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-white text-sm mb-3">Make Money with Us</h3>
            <ul className="space-y-2">
              <li><Link href="/seller" className="hover:underline">Sell on MarketSphere</Link></li>
              <li><Link href="/seller" className="hover:underline">Seller Analytics &amp; Payouts</Link></li>
              <li><Link href="/register" className="hover:underline">Create Vendor Account</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-white text-sm mb-3">Operations &amp; Support</h3>
            <ul className="space-y-2">
              <li><Link href="/orders" className="hover:underline">Track Your Orders</Link></li>
              <li><Link href="/warehouse" className="hover:underline">Warehouse Fulfillment</Link></li>
              <li><Link href="/support" className="hover:underline">Returns &amp; Disputes</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold text-white text-sm mb-3">Trust &amp; Engineering</h3>
            <p className="leading-relaxed text-slate-400">
              Protected by concurrency-safe PostgreSQL inventory locks, HMAC-verified webhooks, and RBAC isolation.
            </p>
          </div>
        </div>
        <div className="mt-8 pt-6 border-t border-slate-700 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} MarketSphere Multi-Vendor Commerce Platform
        </div>
      </div>
    </footer>
  );
}
