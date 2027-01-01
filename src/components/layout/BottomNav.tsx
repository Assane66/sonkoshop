'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Home, LayoutGrid, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';

// Navigation fixe en bas, mobile uniquement (priorité Lélé 2027-01-01) :
// Accueil, Catégories, Favoris, Panier. Fond plein, aucun
// (évite les traînées de repeinture Chrome Android).
export default function BottomNav() {
  const pathname = usePathname();
  const { getCartTotalItems } = useCart();
  const { favoriteIds } = useFavorites();
  const totalItems = getCartTotalItems();

  if (pathname?.startsWith('/admin')) return null;
  // Fiche produit : aucun element fixe (bug prix en traineees au scroll
  // mobile, confirme sur Chrome). Acces panier via le header.
  if (pathname?.startsWith('/products/')) return null;

  const items = [
    { href: '/', label: 'Accueil', icon: Home, badge: 0, active: pathname === '/' },
    {
      href: '/categories',
      label: 'Catégories',
      icon: LayoutGrid,
      badge: 0,
      active: pathname === '/categories' || pathname?.startsWith('/products') === true,
    },
    {
      href: '/favoris',
      label: 'Favoris',
      icon: Heart,
      badge: favoriteIds.length,
      active: pathname === '/favoris',
    },
    {
      href: '/cart',
      label: 'Panier',
      icon: ShoppingBag,
      badge: totalItems,
      active: pathname === '/cart' || pathname?.startsWith('/checkout') === true,
    },
  ];

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-950/10 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ href, label, icon: Icon, badge, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`relative flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 text-[11px] font-bold active:bg-neutral-100 ${
              active ? 'text-brand-green-600' : 'text-neutral-500'
            }`}
          >
            <span className="relative">
              <Icon className={`h-6 w-6 ${active && label === 'Favoris' ? 'fill-brand-green-600' : ''}`} />
              {badge > 0 && (
                <span className="absolute -right-3 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-blue-600 px-1 text-[11px] font-black leading-none text-white ring-2 ring-white">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>
            {label}
            {active && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand-green-600" />}
          </Link>
        ))}
      </div>
    </nav>
  );
}
