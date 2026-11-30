import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MarketSphere | Multi-Vendor Commerce Platform',
  description: 'Multi-vendor marketplace with inventory reservation, seller portal, and analytics',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
