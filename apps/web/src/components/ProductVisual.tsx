import { Headphones, Keyboard, Coffee, Briefcase, Package } from 'lucide-react';

export function ProductVisual({
  slug,
  categorySlug,
  size = 'md',
}: {
  slug?: string;
  categorySlug?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const heightClass = size === 'lg' ? 'h-72' : size === 'sm' ? 'h-24 w-24' : 'h-44';
  const iconClass = size === 'lg' ? 'h-20 w-20' : size === 'sm' ? 'h-9 w-9' : 'h-14 w-14';

  let Icon = Package;
  let gradient = 'from-slate-100 to-slate-200 text-slate-600';

  if (slug?.includes('headphone')) {
    Icon = Headphones;
    gradient = 'from-indigo-50 via-blue-50 to-slate-100 text-indigo-600';
  } else if (slug?.includes('keyboard')) {
    Icon = Keyboard;
    gradient = 'from-slate-100 via-zinc-100 to-slate-200 text-slate-700';
  } else if (slug?.includes('coffee') || categorySlug === 'home-living') {
    Icon = Coffee;
    gradient = 'from-amber-50 via-orange-50 to-stone-100 text-amber-700';
  } else if (slug?.includes('sleeve') || categorySlug === 'accessories') {
    Icon = Briefcase;
    gradient = 'from-emerald-50 via-teal-50 to-slate-100 text-emerald-700';
  }

  return (
    <div
      className={`${heightClass} rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center relative overflow-hidden`}
    >
      <Icon className={`${iconClass} drop-shadow-sm`} />
    </div>
  );
}
