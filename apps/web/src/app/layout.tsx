import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'MarketSphere | Online Shopping for Electronics, Home & Accessories',
  description: 'Multi-vendor marketplace with concurrency-safe inventory reservation, seller portal, and analytics',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-[#eaeded] text-slate-900">
        <Providers>
          <Navbar />
          <div className="min-h-[calc(100vh-140px)]">{children}</div>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
