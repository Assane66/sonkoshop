'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, Heart, ShoppingCart } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';
// Barre fixe bas mobile sur TOUTES les pages client, fiche produit incluse
// (demande Lele 2027-01-01). Pilule solide, aucune animation au scroll,
// ombre legere seulement. Masquee uniquement dans l'admin.
export default function BottomNav() {
  const pathname = usePathname() || '/';
  const { getCartTotalItems } = useCart();
  const { favorites } = useFavorites();
  if (pathname.startsWith('/admin')) return null;
  const items = [
    { href: '/', label: 'Accueil', Icon: Home, badge: 0, active: pathname === '/' },
    { href: '/categories', label: 'Catégories', Icon: LayoutGrid, badge: 0, active: pathname.startsWith('/categories') || pathname.startsWith('/products') },
    { href: '/favoris', label: 'Favoris', Icon: Heart, badge: favorites.length, active: pathname.startsWith('/favoris') },
    { href: '/cart', label: 'Panier', Icon: ShoppingCart, badge: getCartTotalItems(), active: pathname.startsWith('/cart') },
  ];
  const activeIndex = items.findIndex((i) => i.active);
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-3 bottom-3 z-40 rounded-[1.75rem] border border-border bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_4px_14px_rgba(22,69,115,0.12)] md:hidden">
      <div className="relative grid grid-cols-4">
        {/* Pilule qui glisse vers l'onglet actif, ressort leger genre iPhone */}
        {activeIndex >= 0 && <span aria-hidden className="apple-nav-slider absolute bottom-1 left-1 top-1 rounded-2xl bg-brand-green-50" style={{ width: 'calc(25% - 8px)', transform: `translateX(calc(${activeIndex} * (100% + 8px)))` }} />}
        {items.map(({ href, label, Icon, badge, active }) => (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`apple-nav-pill relative z-10 m-1 flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold ${active ? 'text-primary' : 'text-neutral-600'}`}>
            <Icon className={`apple-nav-icon h-6 w-6 ${active ? 'scale-110 -translate-y-0.5' : ''}`} strokeWidth={active ? 2.4 : 2} />
            {label}
            {badge > 0 && <span key={badge} className="apple-badge-pop absolute right-[calc(50%-22px)] top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-white">{badge}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}
