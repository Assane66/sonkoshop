'use client';

import Link from 'next/link';
import { MapPin, User, ShoppingBag, Menu, Search, ArrowUpRight, Truck, Wallet, Flame, Store, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '../ui/sheet';
import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import type { SiteCategory } from '@/types';
import SearchBar from '@/components/SearchBar';

const iconButtonClass =
  'rounded-full text-neutral-800 transition-all duration-300 hover:bg-neutral-950 hover:text-white active:scale-95';

export default function Header() {
  const { getCartTotalItems } = useCart();
  const { user, userData, logout, loading } = useAuth();
  const totalItems = getCartTotalItems();
  const { toast } = useToast();
  const router = useRouter();
  const [navCategories, setNavCategories] = useState<SiteCategory[]>([]);
  const [isMenuSheetOpen, setIsMenuSheetOpen] = useState(false);
  const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);

  useEffect(() => {
    const categoriesCollection = collection(db, 'categories');
    const q = query(categoriesCollection, orderBy('name', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedCategories: SiteCategory[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as SiteCategory));

      const customOrder = ["Maillots", "Chaussures", "Équipements sportifs", "Mode", "Trophées", "Modes", "trophée"];

      const sortedCategories = [...fetchedCategories].sort((a, b) => {
        const indexA = customOrder.indexOf(a.name);
        const indexB = customOrder.indexOf(b.name);

        if (indexA !== -1 && indexB !== -1) {
          return indexA - indexB;
        }
        if (indexA !== -1) {
          return -1;
        }
        if (indexB !== -1) {
          return 1;
        }
        return 0;
      });

      setNavCategories(sortedCategories);
    }, (error) => {
      console.error("Error fetching categories for header:", error);
      toast({ variant: "destructive", title: "Erreur", description: "Impossible de charger les catégories de navigation." });
    });

    return () => unsubscribe();
  }, [toast]);

  const handleLogout = async () => {
    try {
      await logout();
      toast({ title: "Déconnexion réussie" });
      router.push('/');
    } catch (error) {
      toast({ variant: 'destructive', title: "Erreur lors de la déconnexion" });
    }
  };

  const handleMobileLinkClick = () => {
    setIsMenuSheetOpen(false);
  };

  const onSearchResultClick = () => {
    setIsSearchSheetOpen(false);
  };

  const UserMenu = () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className={iconButtonClass}>
          <User className="h-5 w-5" />
          <span className="sr-only">Compte</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5 shadow-xl">
        {loading ? (
            <DropdownMenuItem disabled>Chargement...</DropdownMenuItem>
        ) : user ? (
            <>
            <DropdownMenuLabel className="font-semibold">
                <div className="flex flex-col space-y-1">
                <p className="text-sm font-semibold leading-none">{userData?.fullName}</p>
                <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link href="/account" className="min-h-11 cursor-pointer">Mon Compte</Link></DropdownMenuItem>
            {userData?.role === 'admin' && <DropdownMenuItem asChild><Link href="/admin" className="min-h-11 cursor-pointer">Administration</Link></DropdownMenuItem>}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="min-h-11 cursor-pointer text-destructive">Déconnexion</DropdownMenuItem>
            </>
        ) : (
            <>
            <DropdownMenuItem asChild><Link href="/login" className="min-h-11 cursor-pointer">Se connecter</Link></DropdownMenuItem>
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Achat possible sans compte.</DropdownMenuLabel>
            </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const secondaryLinks = [
    { href: '/products', label: 'Boutique', icon: Store },
    { href: '/products?promo=1', label: 'Bons plans', icon: Flame },
    { href: '/contact', label: 'Contact', icon: Mail },
    { href: '/account', label: 'Mon compte', icon: User },
    { href: '/cart', label: 'Panier', icon: ShoppingBag },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-neutral-950/10 bg-background/80 shadow-[0_10px_40px_-24px_rgba(0,0,0,0.45)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
      <div className="container mx-auto px-4 py-0">
        {/* Main Header */}
        <div className="flex h-16 items-center justify-between gap-1 sm:gap-4">
          {/* Mobile Menu — plein écran immersif */}
          <Sheet open={isMenuSheetOpen} onOpenChange={setIsMenuSheetOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className={`md:hidden ${iconButtonClass}`}>
                <Menu className="h-5 w-5" />
                <span className="sr-only">Ouvrir le menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-full max-w-none overflow-x-hidden overflow-y-auto border-0 bg-neutral-950 p-0 text-white sm:max-w-none [&>button]:right-5 [&>button]:top-5 [&>button]:rounded-full [&>button]:border [&>button]:border-white/25 [&>button]:p-2.5 [&>button]:text-white [&>button]:opacity-100 [&>button]:transition-colors [&>button]:hover:bg-white/10 [&>button>svg]:h-5 [&>button>svg]:w-5"
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <div className="relative flex min-h-full flex-col px-6 pb-8 pt-6">
                {/* Halos de scène, comme le hero d'accueil */}
                <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-red-600/30 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full bg-green-600/25 blur-3xl" />

                <div className="relative">
                  <Link href="/" onClick={handleMobileLinkClick} className="flex items-baseline gap-1">
                    <span className="text-2xl font-black tracking-tight text-white">SONKO</span>
                    <span className="text-2xl font-black tracking-tight text-red-500">SHOP</span>
                    <span aria-hidden className="ml-0.5 h-2 w-2 self-center rounded-full bg-red-500" />
                  </Link>
                  <p className="mt-8 text-[0.7rem] font-extrabold uppercase tracking-[0.3em] text-red-400">
                    Menu — Catégories
                  </p>
                </div>

                <nav className="menu-stagger relative mt-4">
                  {navCategories.map((category, i) => (
                    <Link
                      key={category.id}
                      href={`/products?category=${encodeURIComponent(category.name)}`}
                      className="group flex items-baseline gap-3 border-b border-white/10 py-3.5 transition-transform duration-300 hover:translate-x-2"
                      onClick={handleMobileLinkClick}
                    >
                      <span className="text-xs font-black tabular-nums text-red-500">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="min-w-0 break-words text-[1.65rem] font-black uppercase leading-none tracking-tight text-white transition-colors group-hover:text-red-500 min-[400px]:text-4xl">
                        {category.name.trim()}
                      </span>
                      <ArrowUpRight className="ml-auto h-6 w-6 shrink-0 self-center text-white/30 transition-all group-hover:text-red-500" />
                    </Link>
                  ))}
                </nav>

                <nav className="relative mt-8 grid grid-cols-2 gap-2.5">
                  {secondaryLinks.map(({ href, label, icon: Icon }) => (
                    <Link
                      key={href + label}
                      href={href}
                      onClick={handleMobileLinkClick}
                      className="flex min-h-11 items-center gap-2.5 rounded-2xl border border-white/15 bg-white/5 px-4 py-3.5 text-sm font-bold text-white transition-colors hover:border-red-500/60 hover:bg-red-600/15"
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0 text-red-400" />
                      {label}
                      {label === 'Panier' && totalItems > 0 && (
                        <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-black leading-none text-white">
                          {totalItems > 9 ? '9+' : totalItems}
                        </span>
                      )}
                    </Link>
                  ))}
                </nav>

                {/* Compte dans le menu mobile : visible, tappable,
                    sans forcer l'inscription (achat invité possible). */}
                <div className="relative mt-6 rounded-3xl border border-white/15 bg-white/5 p-4">
                  {user ? (
                    <div className="flex flex-col gap-2">
                      <p className="truncate text-sm font-bold text-white">{userData?.fullName || user.email}</p>
                      <Link href="/account" onClick={handleMobileLinkClick} className="flex min-h-11 items-center justify-center rounded-full bg-white px-4 text-sm font-black text-neutral-950">Mon compte</Link>
                      {userData?.role === 'admin' && (
                        <Link href="/admin" onClick={handleMobileLinkClick} className="flex min-h-11 items-center justify-center rounded-full border border-white/25 px-4 text-sm font-bold text-white">Administration</Link>
                      )}
                      <button type="button" onClick={() => { handleMobileLinkClick(); handleLogout(); }} className="flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-bold text-red-400">Déconnexion</button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <Link href="/login" onClick={handleMobileLinkClick} className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-red-600 px-4 text-base font-black text-white">
                        <User className="h-5 w-5" /> Se connecter
                      </Link>
                      <p className="text-center text-xs leading-relaxed text-white/60">
                        Pas de compte ? Tu peux acheter sans compte.{' '}
                        <Link href="/register" onClick={handleMobileLinkClick} className="font-bold text-white underline underline-offset-2">Créer un compte</Link>
                        {' '}(optionnel)
                      </p>
                    </div>
                  )}
                </div>

                <div aria-hidden className="min-h-10 flex-1" />
                <div className="relative grid grid-cols-2 gap-4 border-t border-white/10 pt-6 text-sm">
                  <div className="flex items-start gap-2.5">
                    <Truck className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                    <p className="leading-snug text-white/80">
                      <span className="block font-black text-white">Livraison 24h</span>
                      Partout au Sénégal
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-green-400" />
                    <p className="leading-snug text-white/80">
                      <span className="block font-black text-white">Paiement Wave</span>
                      Ou à la livraison
                    </p>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Logo */}
          <Link href="/" className="group flex flex-shrink-0 items-baseline gap-1" aria-label="Sonko Shop — accueil">
            <span className="text-[21px] font-black leading-none tracking-tight text-neutral-950 min-[400px]:text-[26px]">SONKO</span>
            <span className="text-[21px] font-black leading-none tracking-tight text-red-600 min-[400px]:text-[26px]">SHOP</span>
            <span aria-hidden className="ml-0.5 h-2 w-2 self-center rounded-full bg-red-600 transition-transform duration-300 group-hover:scale-150" />
          </Link>

          {/* Search Bar - Desktop */}
          <div className="mx-6 hidden max-w-md flex-1 md:flex">
            <SearchBar categories={navCategories} />
          </div>

          {/* Icons */}
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            {/* Mobile Search */}
            <Sheet open={isSearchSheetOpen} onOpenChange={setIsSearchSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className={`md:hidden ${iconButtonClass}`}>
                  <Search className="h-5 w-5" />
                  <span className="sr-only">Rechercher</span>
                </Button>
              </SheetTrigger>
              <SheetContent
                side="top"
                className="overflow-hidden rounded-b-[2rem] border-0 bg-neutral-950 px-6 pb-10 pt-6 text-white shadow-2xl [&>button]:right-5 [&>button]:top-5 [&>button]:rounded-full [&>button]:border [&>button]:border-white/25 [&>button]:p-2.5 [&>button]:text-white [&>button]:opacity-100 [&>button]:transition-colors [&>button]:hover:bg-white/10 [&>button>svg]:h-5 [&>button>svg]:w-5"
              >
                <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-red-600/30 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-green-600/25 blur-3xl" />
                <SheetHeader className="relative mb-5 text-left">
                  <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.3em] text-red-400">Recherche</p>
                  <SheetTitle className="text-3xl font-black tracking-tight text-white">
                    Que cherchez-vous&nbsp;?
                  </SheetTitle>
                </SheetHeader>
                <div className="relative text-neutral-950">
                  <SearchBar onResultClick={onSearchResultClick} isSheet={true} categories={navCategories} />
                </div>
              </SheetContent>
            </Sheet>

            {/* Store Locator - Desktop */}
            <Button variant="ghost" size="icon" className={`hidden md:inline-flex ${iconButtonClass}`}>
              <MapPin className="h-5 w-5" />
              <span className="sr-only">Trouver un magasin</span>
            </Button>

            {/* Compte : icône directe et tappable sur mobile (pas de
                dropdown caché), menu déroulant sur desktop. */}
            <Button variant="ghost" size="icon" asChild className={`relative md:hidden ${iconButtonClass}`}>
              <Link href={user ? '/account' : '/login'} aria-label={user ? 'Mon compte' : 'Se connecter'}>
                <User className="h-5 w-5" />
                {user && <span aria-hidden className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-green-500 ring-2 ring-white" />}
              </Link>
            </Button>
            <div className="hidden md:block">
              <UserMenu />
            </div>

            {/* Cart */}
            <Button variant="ghost" size="icon" asChild className={`relative ${iconButtonClass}`}>
              <Link href="/cart">
                <ShoppingBag className="h-5 w-5" />
                {totalItems > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-black leading-none text-white ring-2 ring-white">
                    {totalItems > 9 ? '9+' : totalItems}
                  </span>
                )}
                <span className="sr-only">Panier</span>
              </Link>
            </Button>
          </div>
        </div>

        {/* Bottom Navigation - Desktop */}
        <nav className="hidden h-12 items-center justify-center gap-6 overflow-x-auto border-t border-neutral-950/10 [scrollbar-width:none] md:flex lg:gap-9 [&::-webkit-scrollbar]:hidden">
          <Link
            href="/products"
            className="nav-link whitespace-nowrap text-xs font-extrabold uppercase tracking-wider text-neutral-800 transition-colors hover:text-neutral-950 lg:text-[13px]"
          >
            Boutique
          </Link>
          {navCategories.slice(0, 6).map(category => (
            <Link
              key={category.id}
              href={`/products?category=${encodeURIComponent(category.name)}`}
              className="nav-link whitespace-nowrap text-xs font-extrabold uppercase tracking-wider text-neutral-600 transition-colors hover:text-neutral-950 lg:text-[13px]"
            >
              {category.name.trim()}
            </Link>
          ))}
          <Link
            href="/products?promo=1"
            className="nav-link flex items-center gap-1 whitespace-nowrap text-xs font-extrabold uppercase tracking-wider text-red-600 transition-colors hover:text-red-700 lg:text-[13px]"
          >
            <Flame className="h-3.5 w-3.5" />
            Bons plans
          </Link>
        </nav>
      </div>
    </header>
  );
}
