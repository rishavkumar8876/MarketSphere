import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  title: 'MarketSphere | Multi-Vendor Commerce Platform',
  description: 'Multi-vendor marketplace with inventory reservation, seller portal, and analytics',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <Navbar />
          <div className="min-h-[calc(100vh-64px)]">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
