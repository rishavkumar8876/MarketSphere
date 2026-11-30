'use client';

import { useState } from 'react';
import { Package } from 'lucide-react';

const SLUG_IMAGE_MAP: Record<string, string> = {
  'noise-canceling-wireless-headphones': '/images/products/headphones.jpg',
  'mechanical-keyboard-75': '/images/products/keyboard.jpg',
  'ceramic-pour-over-coffee-set': '/images/products/coffee-set.jpg',
  'limited-leather-laptop-sleeve': '/images/products/laptop-sleeve.jpg',
};

export function resolveProductImage(slug?: string, imageUrl?: string | null): string | null {
  if (imageUrl) return imageUrl;
  if (slug && SLUG_IMAGE_MAP[slug]) return SLUG_IMAGE_MAP[slug];
  if (slug?.includes('headphone')) return '/images/products/headphones.jpg';
  if (slug?.includes('keyboard')) return '/images/products/keyboard.jpg';
  if (slug?.includes('coffee')) return '/images/products/coffee-set.jpg';
  if (slug?.includes('sleeve')) return '/images/products/laptop-sleeve.jpg';
  return null;
}

export function ProductVisual({
  slug,
  imageUrl,
  title = 'Product',
  size = 'md',
}: {
  slug?: string;
  imageUrl?: string | null;
  categorySlug?: string | null;
  title?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);
  const src = resolveProductImage(slug, imageUrl);
  const heightClass = size === 'lg' ? 'h-80' : size === 'sm' ? 'h-20 w-20' : 'h-48';

  return (
    <div
      className={`${heightClass} w-full rounded-lg bg-white border border-slate-100 flex items-center justify-center relative overflow-hidden p-3`}
    >
      {src && !imgError ? (
        <img
          src={src}
          alt={title}
          onError={() => setImgError(true)}
          className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
        />
      ) : (
        <Package className="h-12 w-12 text-slate-300" />
      )}
    </div>
  );
}
