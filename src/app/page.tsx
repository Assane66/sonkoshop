'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import {
  ArrowRight, BadgeCheck, Banknote, ChevronLeft, ChevronRight,
  PackageOpen, RotateCcw, Smartphone, Truck,
} from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import SearchBar from '@/components/SearchBar';
import ProductImage from '@/components/ProductImage';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/firebase';
import { optimizeCloudinaryUrl } from '@/lib/utils';
import { formatFCFA, getProductPricing, isClothingTopProduct, isProductVisible, isShoeProduct, productHref, } from '@/lib/product-utils';
import type { Banner, Product } from '@/types';

function toProducts(snapshot: { docs: Array<{ id: string; data: () => Record<string, unknown> }> }): Product[] {
  return snapshot.docs
    .map((docSnap) => {
      const data = docSnap.data();
      const imageUrls = Array.isArray(data.imageUrls) && data.imageUrls.length > 0
        ? (data.imageUrls as string[])
        : typeof data.imageUrl === 'string' ? [data.imageUrl] : [];
      return { id: docSnap.id, ...data, imageUrls } as Product;
    })
    .filter(isProductVisible);
}

function SectionTitle({ kicker, title, text, href, linkLabel }: {
  kicker: string; title: string; text: string; href?: string; linkLabel?: string;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.3em] text-brand-blue-600">{kicker}</p>
        <h2 className="break-words text-3xl font-black tracking-tight sm:text-4xl md:text-5xl">{title}</h2>
        <p className="mt-2 max-w-xl text-muted-foreground">{text}</p>
      </div>
      {href && linkLabel && (
        <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary transition-all hover:gap-3">
          {linkLabel} <ArrowRight className="h-5 w-5" />
        </Link>
      )}
    </div>
  );
}

function ProductRail({ products }: { products: Product[] }) {
  const railRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startScroll: number; moved: boolean; pointerId: number } | null>(null);
  const [railDragging, setRailDragging] = useState(false);
  const scrollBy = (direction: number) => {
    railRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });
  };
  return (
    <div className="relative">
      <div
        ref={railRef}
        className={`no-scrollbar -mx-4 flex cursor-grab select-none gap-4 overflow-x-auto overscroll-x-contain px-4 pb-2 [touch-action:pan-x_pan-y] active:cursor-grabbing md:mx-0 md:gap-6 md:px-0 ${railDragging ? '' : 'snap-x snap-proximity'}`}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch') return; // tactile : défilement natif
          dragRef.current = { startX: e.clientX, startScroll: railRef.current?.scrollLeft || 0, moved: false, pointerId: e.pointerId };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current || !railRef.current) return;
          const dx = e.clientX - dragRef.current.startX;
          if (!dragRef.current.moved && Math.abs(dx) > 6) {
            dragRef.current.moved = true;
            setRailDragging(true);
            // Capture seulement après le seuil : les clics produit restent intacts.
            railRef.current.setPointerCapture(dragRef.current.pointerId);
          }
          if (dragRef.current.moved) railRef.current.scrollLeft = dragRef.current.startScroll - dx;
        }}
        onPointerUp={() => { setRailDragging(false); setTimeout(() => { dragRef.current = null; }, 0); }}
        onPointerCancel={() => { setRailDragging(false); dragRef.current = null; }}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (dragRef.current?.moved) { e.preventDefault(); e.stopPropagation(); } }}
      >
        {products.map((product) => (
          <div key={product.id} className="w-[72vw] max-w-[300px] shrink-0 snap-start sm:w-[300px]">
            <ProductCard product={product} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" size="icon" className="rounded-full" onClick={() => scrollBy(-1)} aria-label="Produits précédents">
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <Button variant="outline" size="icon" className="rounded-full" onClick={() => scrollBy(1)} aria-label="Produits suivants">
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [featured, setFeatured] = useState<Product[]>([]);
  const [bonsPlans, setBonsPlans] = useState<Product[]>([]);
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const heroResumeRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Pause temporaire (toucher / choix de vignette) puis reprise auto.
  const pauseHeroTemporarily = useCallback(() => {
    setHeroPaused(true);
    if (heroResumeRef.current) clearTimeout(heroResumeRef.current);
    heroResumeRef.current = setTimeout(() => setHeroPaused(false), 8000);
  }, []);
  const heroTouchRef = useRef<{ startX: number; swiped: boolean } | null>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const thumbsDragRef = useRef<{ startX: number; startScroll: number; moved: boolean; pointerId: number } | null>(null);
  const [thumbsDragging, setThumbsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const productsRef = collection(db, 'products');
    const unsubscribes = [
      onSnapshot(query(collection(db, 'banners'), orderBy('title', 'asc')), (snap) => {
        setBanners(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Banner)));
      }, (error) => console.error('Error fetching banners:', error)),
      onSnapshot(query(productsRef, where('featured', '==', true), limit(12)), (snap) => {
        setFeatured(toProducts(snap));
        setIsLoading(false);
      }, (error) => { console.error('Error fetching featured:', error); setIsLoading(false); }),
      onSnapshot(query(productsRef, where('isBonPlan', '==', true), limit(12)), (snap) => {
        setBonsPlans(toProducts(snap));
      }, (error) => console.error('Error fetching bons plans:', error)),
      onSnapshot(query(productsRef, orderBy('name', 'asc'), limit(100)), (snap) => {
        setCatalogue(toProducts(snap));
      }, (error) => console.error('Error fetching catalogue:', error)),
    ];
    const timer = setTimeout(() => setIsLoading(false), 2500);
    return () => { unsubscribes.forEach((u) => u()); clearTimeout(timer); };
  }, []);

  const heroProducts = useMemo(() => {
    const pool = featured.length > 0 ? featured : catalogue;
    return pool.filter((p) => p.imageUrls?.[0] && p.stock > 0).slice(0, 5);
  }, [featured, catalogue]);

  const heroProduct = heroProducts[heroIndex % Math.max(heroProducts.length, 1)];

  const nextHero = useCallback((direction: number) => {
    setHeroIndex((i) => (i + direction + heroProducts.length) % Math.max(heroProducts.length, 1));
  }, [heroProducts.length]);

  useEffect(() => {
    if (heroPaused || heroProducts.length < 2) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => nextHero(1), 5000);
    return () => clearInterval(id);
  }, [heroPaused, heroProducts.length, nextHero]);

  // Déduplication entre sections (design 2026-12-24) : chaque section
  // montre des produits distincts de celles au-dessus, avec repli propre
  // si le catalogue ne suffit pas à remplir la section.
  const shoes = useMemo(
    () => catalogue.filter(isShoeProduct).slice(0, 10),
    [catalogue],
  );
  // Le rail laisse les chaussures à leur section dédiée.
  const railProducts = useMemo(() => {
    const pool = catalogue.length > 0 ? catalogue : featured;
    const diverse = pool.filter((p) => !isShoeProduct(p));
    return (diverse.length >= 6 ? diverse : pool).slice(0, 12);
  }, [catalogue, featured]);
  const railIds = useMemo(() => new Set(railProducts.map((p) => p.id)), [railProducts]);
  // FIT : uniquement des vêtements portables (pas de ballon/médaille/crampons),
  // avec image, et si possible pas déjà vus dans le hero ni le rail.
  const fitCenter = useMemo(() => {
    const heroIds = new Set(heroProducts.map((p) => p.id));
    const candidates = [...featured, ...catalogue].filter(
      (p) => p.imageUrls?.[0] && p.stock > 0 && isClothingTopProduct(p),
    );
    return candidates.find((p) => !heroIds.has(p.id) && !railIds.has(p.id))
      || candidates.find((p) => !railIds.has(p.id))
      || candidates[0];
  }, [featured, catalogue, heroProducts, railIds]);
  const fitAround = useMemo(() => {
    const pool = catalogue.filter(
      (p) => p.id !== fitCenter?.id && p.imageUrls?.[0] && isClothingTopProduct(p),
    );
    const fresh = pool.filter((p) => !railIds.has(p.id));
    return (fresh.length >= 4 ? fresh : pool).slice(0, 4);
  }, [catalogue, fitCenter, railIds]);
  // Meilleures ventes : vedettes pas déjà montrées, complétées si besoin.
  const bestSellers = useMemo(() => {
    const seen = new Set([...railIds, ...shoes.map((p) => p.id), fitCenter?.id, ...fitAround.map((p) => p.id)]);
    const fresh = featured.filter((p) => !seen.has(p.id));
    const fill = catalogue.filter((p) => !seen.has(p.id) && !fresh.some((f) => f.id === p.id) && p.imageUrls?.[0]);
    const picked = [...fresh, ...fill].slice(0, 8);
    return picked.length >= 4 ? picked : featured.slice(0, 8);
  }, [featured, catalogue, railIds, shoes, fitCenter, fitAround]);
  // Bons plans : promos réellement valides, plus grosse réduction d'abord,
  // sans répéter les produits des sections précédentes si possible.
  const promoProducts = useMemo(() => {
    const pool = new Map<string, Product>();
    for (const p of [...bonsPlans, ...catalogue]) pool.set(p.id, p);
    const promos = [...pool.values()]
      .filter((p) => getProductPricing(p).isPromo)
      .sort((a, b) => getProductPricing(b).discountPercent - getProductPricing(a).discountPercent);
    const seen = new Set([
      ...railIds, ...shoes.map((p) => p.id), fitCenter?.id,
      ...fitAround.map((p) => p.id), ...bestSellers.map((p) => p.id),
    ]);
    const fresh = promos.filter((p) => !seen.has(p.id));
    return fresh.length >= 4 ? fresh : promos;
  }, [bonsPlans, catalogue, railIds, shoes, fitCenter, fitAround, bestSellers]);
  // Catégories réelles du catalogue, dans un ordre éditorial, avec
  // l'image d'un produit de chaque catégorie et le nombre d'articles.
  const categoryCards = useMemo(() => {
    const order = ['Maillots', 'Chaussures', 'Équipements sportifs', 'Mode', 'Trophées'];
    const byCategory = new Map<string, Product[]>();
    for (const p of catalogue) {
      const cat = p.category?.trim();
      if (!cat || !p.imageUrls?.[0]) continue;
      byCategory.set(cat, [...(byCategory.get(cat) || []), p]);
    }
    return [...byCategory.entries()]
      .map(([name, items]) => ({ name, count: items.length, image: items[0].imageUrls[0] }))
      .sort((a, b) => {
        const ia = order.indexOf(a.name); const ib = order.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || b.count - a.count;
      })
      .slice(0, 5);
  }, [catalogue]);
  const heroBanner = banners.find((b) => b.placement === 'top_carousel');
  const heroPricing = heroProduct ? getProductPricing(heroProduct) : null;

  return (
    <div className="bg-background text-foreground">
      {/* Mobile d'abord : recherche rapide + catégories accessibles */}
      <section className="bg-neutral-50 px-4 pb-3 pt-4 md:hidden">
        <SearchBar />
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href="/products" className="flex min-h-11 shrink-0 items-center rounded-full bg-brand-blue-600 px-4 text-sm font-bold text-white">
            Tout
          </Link>
          {categoryCards.map((cat) => (
            <Link
              key={cat.name}
              href={`/products?category=${encodeURIComponent(cat.name)}`}
              className="flex min-h-11 shrink-0 items-center rounded-full border border-neutral-950/10 bg-white px-4 text-sm font-bold text-neutral-800 shadow-sm"
            >
              {cat.name}
            </Link>
          ))}
          <Link href="/products?promo=1" className="flex min-h-11 shrink-0 items-center rounded-full bg-brand-green-600 px-4 text-sm font-bold text-white">
            Bons plans
          </Link>
        </div>
      </section>

      <section
        className="scene-3d relative overflow-hidden bg-neutral-950 text-white"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
        onTouchStart={pauseHeroTemporarily}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_35%,rgba(22,69,115,0.35),transparent_65%),radial-gradient(50%_40%_at_15%_85%,rgba(37,109,7,0.28),transparent_65%)]" />
        <p aria-hidden className="text-outline pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 whitespace-nowrap text-[22vw] font-black leading-none tracking-tighter md:text-[13rem]">
          SONKO
        </p>

        <div className="container relative mx-auto grid min-h-[34rem] grid-rows-[auto_minmax(0,1fr)_auto] sm:min-h-[38rem] items-center gap-2 px-4 pb-5 pt-5 md:h-auto md:min-h-[92svh] md:grid-cols-2 md:grid-rows-[auto_auto] md:gap-x-10 md:gap-y-4 md:pb-16 md:pt-20">
          <div className="order-1 min-w-0 max-w-full md:order-none md:self-end">
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.25em] md:mb-4 md:px-4 md:py-1.5 md:text-xs">
              <BadgeCheck className="h-4 w-4 text-brand-green-400" /> Livraison offerte dès 50 000 FCFA
            </p>
            <h1 className="max-w-full break-words text-[clamp(2.1rem,10vw,3.75rem)] font-black leading-[0.95] tracking-tight lg:text-7xl">
              Try the <br className="hidden md:block" />Look<span className="text-brand-blue-500">.</span>
            </h1>
            <p className="mt-5 hidden max-w-md break-words pr-2 text-base text-white/75 sm:text-lg md:block">
              Maillots, crampons et équipements sportifs — choisis ton style,
              paie à la livraison ou via Wave. Commandé avant 17h, livré demain à Dakar.
            </p>
          </div>

          <div className="order-3 min-w-0 max-w-full md:order-none md:col-start-1 md:self-start">

            {heroProduct && heroPricing && (
              <div key={heroProduct.id} className="animate-fade-in mt-1 md:mt-6">
                <p className="text-[11px] uppercase tracking-widest text-white/60 md:text-sm">{heroProduct.category}</p>
                <Link href={productHref(heroProduct)} className="block" aria-label={`Voir la fiche ${heroProduct.name?.trim() || 'du produit'}`}>
                <p className="mt-0.5 max-w-full truncate pr-2 text-[clamp(1.05rem,5vw,1.5rem)] font-bold leading-snug underline-offset-4 hover:underline md:mt-1 md:whitespace-normal">{heroProduct.name?.trim()}</p>
                <p className="mt-2 flex items-baseline gap-3">
                  <span className="text-2xl font-black md:text-3xl">{formatFCFA(heroPricing.displayPrice)}</span>
                  {heroPricing.isPromo && (
                    <>
                      <span className="text-white/50 line-through">{formatFCFA(heroPricing.originalPrice!)}</span>
                      <span className="rounded-full bg-brand-blue-600 px-2.5 py-1 text-xs font-bold">-{heroPricing.discountPercent}%</span>
                    </>
                  )}
                </p>
                </Link>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-2 md:mt-8 md:gap-3">
              {heroProduct && (
                <Button asChild size="lg" className="h-11 rounded-full bg-brand-blue-600 px-5 text-sm font-bold text-white hover:bg-brand-blue-500 md:h-12 md:px-8 md:text-base">
                  <Link href={productHref(heroProduct)}>Je veux ce look <ArrowRight className="ml-2 h-5 w-5" /></Link>
                </Button>
              )}
              <Button asChild size="lg" variant="outline" className="hidden h-11 rounded-full border-white/40 bg-transparent px-5 text-sm font-bold text-white hover:bg-white hover:text-black min-[430px]:inline-flex md:h-12 md:px-8 md:text-base">
                <Link href="/products">Voir toute la boutique</Link>
              </Button>
            </div>

            {heroProducts.length > 1 && (
              <div className="relative z-20 mt-3 flex items-center gap-2 md:mt-10 md:gap-3">
                <Button variant="ghost" size="icon" className="rounded-full text-white hover:bg-white/10" onClick={() => nextHero(-1)} aria-label="Look précédent">
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <div
                  ref={thumbsRef}
                  className={`no-scrollbar flex min-w-0 flex-1 cursor-grab select-none gap-2 overflow-x-auto overscroll-x-contain py-1 [touch-action:pan-x_pan-y] active:cursor-grabbing sm:flex-none ${thumbsDragging ? '' : 'snap-x snap-proximity'}`}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') return;
                    thumbsDragRef.current = { startX: e.clientX, startScroll: thumbsRef.current?.scrollLeft || 0, moved: false, pointerId: e.pointerId };
                  }}
                  onPointerMove={(e) => {
                    if (!thumbsDragRef.current || !thumbsRef.current) return;
                    const dx = e.clientX - thumbsDragRef.current.startX;
                    if (!thumbsDragRef.current.moved && Math.abs(dx) > 6) {
                      thumbsDragRef.current.moved = true;
                      setThumbsDragging(true);
                      thumbsRef.current.setPointerCapture(thumbsDragRef.current.pointerId);
                    }
                    if (thumbsDragRef.current.moved) thumbsRef.current.scrollLeft = thumbsDragRef.current.startScroll - dx;
                  }}
                  onPointerUp={() => { setThumbsDragging(false); setTimeout(() => { thumbsDragRef.current = null; }, 0); }}
                  onPointerCancel={() => { setThumbsDragging(false); thumbsDragRef.current = null; }}
                  onDragStart={(e) => e.preventDefault()}
                  onClickCapture={(e) => { if (thumbsDragRef.current?.moved) { e.preventDefault(); e.stopPropagation(); } }}
                >
                  {/* Vignettes = sélection du look : le grand produit
                      change immédiatement, visible sans scroll (hero
                      mobile compact). La fiche s'ouvre via le grand
                      produit, le nom/prix ou « Je veux ce look ». */}
                  {heroProducts.map((p, i) => {
                    const active = i === heroIndex % heroProducts.length;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setHeroIndex(i); pauseHeroTemporarily(); }}
                        aria-label={`Afficher ce look : ${p.name?.trim()}`}
                        aria-pressed={active}
                        className={`relative h-12 w-12 shrink-0 snap-start overflow-hidden rounded-2xl border-2 bg-white/10 transition-all md:h-14 md:w-14 ${active ? 'border-brand-blue-500 scale-105 shadow-[0_0_0_3px_rgba(22,69,115,0.35)]' : 'border-white/20 opacity-70 hover:opacity-100'}`}
                      >
                        <ProductImage src={p.imageUrls[0]} alt="" width={600} sizes="56px" className="object-contain p-1" loading="lazy" draggable={false} />
                      </button>
                    );
                  })}
                </div>
                <Button variant="ghost" size="icon" className="rounded-full text-white hover:bg-white/10" onClick={() => nextHero(1)} aria-label="Look suivant">
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>
            )}
          </div>

          <div className="relative order-2 flex min-h-0 min-w-0 items-center justify-center self-stretch md:order-none md:col-start-2 md:row-span-2 md:row-start-1">
            <div className="absolute h-[70%] w-[70%] rounded-full bg-white/10 blur-3xl" aria-hidden />
            {isLoading && !heroProduct ? (
              <div className="h-full max-h-[520px] w-full max-w-[520px] animate-pulse rounded-[2.5rem] bg-white/10 md:aspect-square md:h-auto" />
            ) : heroProduct ? (
              <Link
                key={heroProduct.id}
                href={productHref(heroProduct)}
                className="hero-product-3d relative z-0 block h-full max-h-full w-full max-w-[440px] [touch-action:pan-y] md:aspect-square md:h-auto md:max-w-[560px]"
                aria-label={`Voir ${heroProduct.name?.trim() || 'ce produit'}`}
                onTouchStart={(e) => {
                  heroTouchRef.current = { startX: e.touches[0].clientX, swiped: false };
                }}
                onTouchMove={(e) => {
                  if (!heroTouchRef.current) return;
                  const dx = e.touches[0].clientX - heroTouchRef.current.startX;
                  if (Math.abs(dx) > 48 && !heroTouchRef.current.swiped) {
                    heroTouchRef.current.swiped = true;
                    pauseHeroTemporarily();
                    nextHero(dx < 0 ? 1 : -1);
                  }
                }}
                onClick={(e) => { if (heroTouchRef.current?.swiped) e.preventDefault(); }}
              >
                {/* Scène sombre : le produit détouré flotte dessus, halo + ombre au sol. */}
                <span aria-hidden className="product-stage-dark absolute inset-x-2 inset-y-4 rounded-[2.5rem] ring-1 ring-white/10 md:inset-4" />
                <span aria-hidden className="absolute bottom-[7%] left-1/2 h-8 w-[62%] -translate-x-1/2 rounded-[100%] bg-black/60 blur-xl" />
                <ProductImage
                  src={heroProduct.imageUrls[0]}
                  alt={heroProduct.name?.trim() || 'Produit Sonko Shop'}
                  width={1000}
                  priority
                  sizes="(max-width: 768px) 92vw, 560px"
                  className="product-shadow object-contain p-3 md:p-8"
                />
              </Link>
            ) : heroBanner ? (
              <div className="relative h-full max-h-[420px] w-full max-w-[560px] overflow-hidden rounded-[2.5rem] md:aspect-[4/3] md:h-auto">
                <Image src={optimizeCloudinaryUrl(heroBanner.imageUrl, 1000)} alt={heroBanner.title} fill priority sizes="(max-width: 768px) 92vw, 560px" className="object-cover" />
              </div>
            ) : null}
          </div>
        </div>
      </section>


      <main className="container mx-auto px-4">
        {railProducts.length > 0 && (
          <section className="py-14 md:py-20">
            <SectionTitle
              kicker="Le rail Sonko"
              title="Fais défiler ton style"
              text="Glisse de gauche à droite, comme dans une vraie boutique. Touche un produit pour le voir en grand."
              href="/products"
              linkLabel="Voir tous les produits"
            />
            <ProductRail products={railProducts} />
          </section>
        )}

        {fitCenter && fitAround.length >= 2 && (
          <section className="scene-3d relative overflow-hidden rounded-[2.5rem] bg-neutral-950 px-4 py-16 text-white md:px-10 md:py-20">
            <p aria-hidden className="text-outline pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap text-[26vw] font-black leading-none md:text-[11rem]">
              FIT
            </p>
            <div className="relative text-center">
              <p className="text-xs font-bold uppercase tracking-[0.3em] text-brand-blue-500">Le look du moment</p>
              <h2 className="mt-2 text-4xl font-black tracking-tight md:text-5xl">Compose ton fit</h2>
              <p className="mx-auto mt-3 max-w-md text-white/70">
                Un produit vedette au centre, les pièces qui vont avec autour. Tout est en stock, date de livraison estimée sur chaque fiche.
              </p>
            </div>

            <div className="relative mx-auto mt-12 grid max-w-5xl grid-cols-2 items-center gap-4 md:grid-cols-[1fr_1.4fr_1fr]">
              <div className="order-2 flex flex-col gap-4 md:order-1">
                {fitAround.slice(0, 2).map((p) => (
                  <Link key={p.id} href={productHref(p)} className="orbit-card group rounded-3xl bg-white/5 p-3 ring-1 ring-white/10">
                    <span className="product-stage-dark relative block aspect-square overflow-hidden rounded-2xl">
                      <ProductImage src={p.imageUrls[0]} alt={p.name?.trim() || ''} width={600} sizes="220px" className="product-shadow object-contain p-2" loading="lazy" />
                    </span>
                    <span className="mt-2 block truncate text-sm font-bold text-white">{p.name?.trim()}</span>
                    <span className="text-base font-black text-brand-blue-400">{formatFCFA(getProductPricing(p).displayPrice)}</span>
                  </Link>
                ))}
              </div>

              <Link href={productHref(fitCenter)} className="order-1 col-span-2 mx-auto block w-full max-w-[420px] md:order-2 md:col-span-1">
                <span className="product-stage-dark relative block aspect-square overflow-hidden rounded-[2rem] ring-1 ring-white/15">
                  <span aria-hidden className="absolute bottom-[6%] left-1/2 h-8 w-[60%] -translate-x-1/2 rounded-[100%] bg-black/60 blur-xl" />
                  <span className="hero-product-3d absolute inset-0 block">
                    <ProductImage
                      src={fitCenter.imageUrls[0]}
                      alt={fitCenter.name?.trim() || 'Produit vedette'}
                      width={1000}
                      sizes="(max-width: 768px) 80vw, 420px"
                      className="product-shadow object-contain p-6 md:p-10"
                      loading="lazy"
                    />
                  </span>
                  <span className="absolute left-4 top-4 rounded-full bg-brand-blue-600 px-3 py-1 text-xs font-bold uppercase tracking-widest text-white">
                    Produit vedette
                  </span>
                </span>
                <span className="mt-2 block text-center text-xl font-bold">{fitCenter.name?.trim()}</span>
                <span className="block text-center text-lg font-black text-brand-blue-500">
                  {formatFCFA(getProductPricing(fitCenter).displayPrice)}
                </span>
              </Link>

              <div className="order-3 flex flex-col gap-4">
                {fitAround.slice(2, 4).map((p) => (
                  <Link key={p.id} href={productHref(p)} className="orbit-card group rounded-3xl bg-white/5 p-3 ring-1 ring-white/10">
                    <span className="product-stage-dark relative block aspect-square overflow-hidden rounded-2xl">
                      <ProductImage src={p.imageUrls[0]} alt={p.name?.trim() || ''} width={600} sizes="220px" className="product-shadow object-contain p-2" loading="lazy" />
                    </span>
                    <span className="mt-2 block truncate text-sm font-bold text-white">{p.name?.trim()}</span>
                    <span className="text-base font-black text-brand-blue-400">{formatFCFA(getProductPricing(p).displayPrice)}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {shoes.length > 0 && (
          <section className="py-14 md:py-20">
            <SectionTitle
              kicker="Aux pieds"
              title="Chaussures & crampons"
              text="Prêt pour le terrain : crampons et baskets des grandes marques, aux meilleurs prix."
              href={`/products?category=${encodeURIComponent('Chaussures')}`}
              linkLabel="Toutes les chaussures"
            />
            <ProductRail products={shoes} />
          </section>
        )}

        <section className="py-6 md:py-10">
          <SectionTitle
            kicker="Top produits"
            title="Nos Meilleures Ventes"
            text="Les produits que les clients commandent le plus en ce moment."
            href="/products"
            linkLabel="Voir tous les produits"
          />
          {isLoading && featured.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {[...Array(4)].map((_, i) => <div key={i} className="h-96 animate-pulse rounded-2xl bg-secondary" />)}
            </div>
          ) : bestSellers.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {bestSellers.map((product, i) => <div key={product.id} className="stagger-item" style={{ animationDelay: `${(i % 4) * 60}ms` }}><ProductCard product={product} /></div>)}
            </div>
          ) : (
            <div className="py-16 text-center">
              <PackageOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground opacity-50" />
              <p className="text-lg text-muted-foreground">Aucun produit en vedette pour le moment.</p>
            </div>
          )}
        </section>

        {categoryCards.length > 0 && (
          <section className="py-14 md:py-20">
            <SectionTitle
              kicker="Collections"
              title="Explorez nos Catégories"
              text="Maillots, chaussures, équipements, mode et trophées : choisis ta catégorie, livraison offerte dès 50 000 FCFA."
              href="/products"
              linkLabel="Toute la boutique"
            />
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-5">
              {categoryCards.map((cat, i) => (
                <Link
                  key={cat.name}
                  href={`/products?category=${encodeURIComponent(cat.name)}`}
                  className={`group relative block overflow-hidden rounded-[2rem] bg-neutral-950 ring-1 ring-white/10 ${i === 0 ? 'col-span-2 aspect-[2/1] lg:col-span-1 lg:aspect-[3/4]' : 'aspect-[3/4]'}`}
                >
                  <span className="product-stage-dark absolute inset-0" aria-hidden />
                  <ProductImage
                    src={cat.image}
                    alt={cat.name}
                    width={600}
                    sizes="(max-width: 768px) 50vw, 240px"
                    className="product-shadow object-contain p-6 transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-4 pt-10">
                    <span className="block text-base font-black leading-tight text-white sm:text-lg">{cat.name}</span>
                    <span className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand-blue-400">
                      {cat.count} article{cat.count > 1 ? 's' : ''} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {promoProducts.length > 0 && (
        <section className="pb-14 md:pb-20">
          <div className="rounded-[2.5rem] bg-secondary p-6 md:p-12">
            <SectionTitle
              kicker="Promotions"
              title="Bons Plans"
              text="Des offres exclusives et des réductions limitées, avant rupture de stock."
              href="/products?promo=1"
              linkLabel="Voir tous les bons plans"
            />
            {isLoading && promoProducts.length === 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
                {[...Array(4)].map((_, i) => <div key={i} className="h-96 animate-pulse rounded-2xl bg-background" />)}
              </div>
            ) : promoProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
                {promoProducts.slice(0, 8).map((product, i) => <div key={product.id} className="stagger-item" style={{ animationDelay: `${(i % 4) * 60}ms` }}><ProductCard product={product} /></div>)}
              </div>
            ) : (
              <div className="py-12 text-center">
                <PackageOpen className="mx-auto mb-4 h-12 w-12 text-muted-foreground opacity-50" />
                <p className="text-lg text-muted-foreground">Aucun bon plan pour le moment.</p>
              </div>
            )}
          </div>
        </section>
        )}

        <section className="grid grid-cols-2 gap-3 pb-16 sm:gap-4 lg:grid-cols-4">
          {[
            { icon: Truck, title: 'Livraison rapide', text: 'Commandé avant 17h, livré demain à Dakar. Offerte dès 50 000 FCFA.' },
            { icon: Banknote, title: 'Paiement à la livraison', text: 'Tu paies quand tu reçois ton produit.' },
            { icon: Smartphone, title: 'Paiement Wave', text: 'Paie avec Wave, on confirme ensemble sur WhatsApp.' },
            { icon: RotateCcw, title: 'Retours sous 7 jours', text: 'Article non porté, avec étiquettes. Voir les conditions.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="glass-card p-4 sm:p-5">
              <Icon className="mb-3 h-7 w-7 text-brand-blue-600" />
              <h3 className="font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
