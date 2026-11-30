import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold tracking-tight text-indigo-600">
            MarketSphere
          </Link>
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link href="/products" className="hover:text-slate-900">Catalog</Link>
            <Link href="/seller" className="hover:text-slate-900">Seller Portal</Link>
            <Link href="/warehouse" className="hover:text-slate-900">Warehouse</Link>
            <Link href="/support" className="hover:text-slate-900">Support</Link>
            <Link href="/admin" className="hover:text-slate-900">Admin</Link>
          </nav>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-4 py-16">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">
          Multi-Vendor Commerce, Inventory &amp; Order Platform
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Discover verified sellers, reserve inventory safely, and track orders from warehouse to doorstep.
        </p>
      </section>
    </main>
  );
}
