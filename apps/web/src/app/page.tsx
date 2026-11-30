import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-14">
      <section className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-10 text-white shadow-sm">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">
          MarketSphere Multi-Vendor Marketplace
        </h1>
        <p className="mt-4 max-w-2xl text-indigo-100 text-base sm:text-lg">
          Shop verified independent sellers with concurrency-safe inventory reservation, transparent order tracking, and fast fulfillment.
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link
            href="/products"
            className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-indigo-600 hover:bg-indigo-50"
          >
            Browse Catalog
          </Link>
          <Link
            href="/seller"
            className="rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            Seller Portal
          </Link>
        </div>
      </section>

      <section className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: 'Customer Storefront', desc: 'Search, filter, cart, coupons, checkout & returns.', href: '/products' },
          { title: 'Seller Portal', desc: 'Manage catalog, SKUs, orders & settlements.', href: '/seller' },
          { title: 'Warehouse Ops', desc: 'Stock receiving, adjustments & reservation sweeps.', href: '/warehouse' },
          { title: 'Support & Admin', desc: 'Returns, idempotent refunds, seller approvals.', href: '/admin' },
        ].map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="rounded-xl border bg-white p-6 shadow-sm hover:border-indigo-300 transition"
          >
            <h2 className="font-semibold text-slate-900">{card.title}</h2>
            <p className="mt-2 text-sm text-slate-600">{card.desc}</p>
          </Link>
        ))}
      </section>
    </main>
  );
}
