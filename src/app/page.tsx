'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { ArrowRight } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import SearchBar from '@/components/SearchBar';
import ProductImage from '@/components/ProductImage';
import { db } from '@/lib/firebase';
import { formatFCFA, getProductPricing, isProductVisible, productHref } from '@/lib/product-utils';
import { CATEGORY_ORDER } from '@/lib/categories';
import type { Product } from '@/types';

// Accueil simple (demande de Lélé, 2027-01-01) : fond blanc, recherche,
// bannière, catégories, grille de produits. Rien d'autre.
export default function HomePage() {
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, 'products'), orderBy('name', 'asc'), limit(100)),
      (snap) => {
        const all = snap.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const imageUrls = Array.isArray(data.imageUrls) && data.imageUrls.length > 0
              ? (data.imageUrls as string[])
              : typeof data.imageUrl === 'string' ? [data.imageUrl] : [];
            return { id: docSnap.id, ...data, imageUrls } as Product;
          })
          .filter(isProductVisible);
        setCatalogue(all);
        setIsLoading(false);
      },
      (error) => { console.error('Error fetching catalogue:', error); setIsLoading(false); },
    );
    const timer = setTimeout(() => setIsLoading(false), 2500);
    return () => { unsubscribe(); clearTimeout(timer); };
  }, []);

  const categories = useMemo(() => {
    const order = CATEGORY_ORDER as readonly string[];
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
      });
  }, [catalogue]);

  const hero = useMemo(
    () => catalogue.find((p) => p.featured && p.imageUrls?.[0] && p.stock > 0)
      || catalogue.find((p) => p.imageUrls?.[0] && p.stock > 0),
    [catalogue],
  );
  const products = useMemo(() => catalogue.slice(0, 12), [catalogue]);
  const promos = useMemo(
    () => catalogue.filter((p) => getProductPricing(p).isPromo).slice(0, 4),
    [catalogue],
  );

  return (
    <div className="bg-white text-neutral-900">
      <main className="mx-auto max-w-6xl px-4 pb-16">
        <section className="pt-4 md:pt-8">
          <div className="md:hidden"><SearchBar /></div>
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:mt-0 md:px-0">
            <Link href="/products" className="flex min-h-11 shrink-0 items-center rounded-full bg-neutral-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-700">
              Tout
            </Link>
            {categories.map((cat) => (
              <Link
                key={cat.name}
                href={`/products?category=${encodeURIComponent(cat.name)}`}
                className="flex min-h-11 shrink-0 items-center rounded-full bg-neutral-100 px-4 text-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-200"
              >
                {cat.name}
              </Link>
            ))}
            <Link href="/products?promo=1" className="flex min-h-11 shrink-0 items-center rounded-full bg-brand-green-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-green-500">
              Bons plans
            </Link>
          </div>
        </section>

        {hero && (
          <Link
            href={productHref(hero)}
            className="group relative mt-4 block overflow-hidden rounded-3xl bg-neutral-100 transition-shadow duration-300 hover:shadow-lg md:mt-6"
            aria-label={`Voir ${hero.name?.trim() || 'ce produit'}`}
          >
            <span className="relative block aspect-[4/3] sm:aspect-[16/7]">
              <ProductImage
                src={hero.imageUrls[0]}
                alt={hero.name?.trim() || 'Produit Sonko Shop'}
                width={1000}
                priority
                sizes="(max-width: 768px) 100vw, 1100px"
                className="object-contain p-6 transition-transform duration-500 ease-out group-hover:scale-[1.03] md:p-10"
              />
            </span>
            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 md:p-7">
              <span className="min-w-0">
                <span className="block text-xs font-bold uppercase tracking-widest text-brand-blue-600">Nouveautés</span>
                <span className="mt-1 block truncate text-xl font-black tracking-tight md:text-3xl">{hero.name?.trim()}</span>
                <span className="mt-1 block text-lg font-black text-brand-green-600 md:text-2xl">
                  {formatFCFA(getProductPricing(hero).displayPrice)}
                </span>
              </span>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-white transition-transform duration-300 group-hover:translate-x-1">
                <ArrowRight className="h-5 w-5" />
              </span>
            </span>
          </Link>
        )}

        <section className="mt-10 md:mt-14">
          <div className="mb-5 flex items-end justify-between gap-3">
            <h2 className="text-2xl font-black tracking-tight md:text-3xl">Produits</h2>
            <Link href="/products" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-blue-600 hover:underline">
              Tout voir <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {isLoading && products.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {[...Array(8)].map((_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-3xl bg-neutral-100" />)}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {products.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          )}
        </section>

        {categories.length > 0 && (
          <section className="mt-12 md:mt-16">
            <div className="mb-5 flex items-end justify-between gap-3">
              <h2 className="text-2xl font-black tracking-tight md:text-3xl">Catégories</h2>
              <Link href="/categories" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-blue-600 hover:underline">
                Tout voir <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {categories.map((cat) => (
                <Link
                  key={cat.name}
                  href={`/products?category=${encodeURIComponent(cat.name)}`}
                  className="group relative flex items-center justify-between overflow-hidden rounded-3xl bg-neutral-100 transition-shadow duration-300 hover:shadow-md"
                >
                  <span className="relative z-10 p-5 md:p-7">
                    <span className="block text-xl font-black tracking-tight md:text-2xl">{cat.name}</span>
                    <span className="mt-1 block text-sm font-medium text-neutral-500">
                      {cat.count} article{cat.count > 1 ? 's' : ''}
                    </span>
                  </span>
                  <span className="relative block h-28 w-32 shrink-0 sm:h-32 sm:w-44">
                    <ProductImage
                      src={cat.image}
                      alt={cat.name}
                      width={600}
                      sizes="180px"
                      className="object-contain p-3 transition-transform duration-500 ease-out group-hover:scale-105"
                      loading="lazy"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {promos.length > 0 && (
          <section className="mt-12 md:mt-16">
            <div className="mb-5 flex items-end justify-between gap-3">
              <h2 className="text-2xl font-black tracking-tight md:text-3xl">Bons plans</h2>
              <Link href="/products?promo=1" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-blue-600 hover:underline">
                Tout voir <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {promos.map((product) => <ProductCard key={product.id} product={product} />)}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
