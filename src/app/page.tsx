'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ArrowRight,
  Layers,
  MessageCircle,
  PackageOpen,
  PersonStanding,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Truck,
  Wind,
} from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import ProductImage from '@/components/ProductImage';
import SearchBar from '@/components/SearchBar';
import { db } from '@/lib/firebase';
import {
  formatFCFA,
  getProductPricing,
  isProductVisible,
  pickPopularProducts,
  productHref,
  sortProductsByNewest,
  summarizeCategories,
} from '@/lib/product-utils';
import type { Product } from '@/types';

const WHATSAPP_URL = `https://wa.me/221784513633?text=${encodeURIComponent(
  'Bonjour Sonko Shop, j’ai une question sur un produit.',
)}`;

function SectionHeader({
  title,
  text,
  href,
  linkLabel,
}: {
  title: string;
  text?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">{title}</h2>
        {text && <p className="mt-1 text-sm text-muted-foreground">{text}</p>}
      </div>
      {href && linkLabel && (
        <Link
          href={href}
          className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-bold text-brand-blue-600"
        >
          {linkLabel} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
      {[...Array(4)].map((_, i) => (
        <div key={i} className="apple-skeleton aspect-[3/4] rounded-3xl bg-neutral-100" />
      ))}
    </div>
  );
}

/**
 * Accueil mobile simple et clair : recherche visible, bannière statique
 * avec un produit réel, vraies catégories avec compteurs, produits
 * populaires, nouveautés (dates réelles), promotions seulement si elles
 * existent, et raisons de commander sans fausse promesse.
 */
export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  useEffect(() => {
    try { setRecentIds(JSON.parse(localStorage.getItem('sonko-recently-viewed') || '[]')); } catch {}
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'products'), orderBy('name', 'asc'), limit(300));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const imageUrls =
            Array.isArray(data.imageUrls) && data.imageUrls.length > 0
              ? (data.imageUrls as string[])
              : typeof data.imageUrl === 'string' && data.imageUrl
                ? [data.imageUrl]
                : [];
          return { id: docSnap.id, ...data, imageUrls } as Product;
        });
        setProducts(fetched.filter(isProductVisible));
        setIsLoading(false);
      },
      (error) => {
        console.error('Error fetching products:', error);
        setHasError(true);
        setIsLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  const categories = useMemo(() => summarizeCategories(products), [products]);
  const popular = useMemo(() => pickPopularProducts(products, 8), [products]);
  const heroProduct = popular[0];
  const newest = useMemo(() => {
    const popularIds = new Set(popular.map((p) => p.id));
    const sorted = sortProductsByNewest(products.filter((p) => p.imageUrls?.[0]));
    const fresh = sorted.filter((p) => !popularIds.has(p.id));
    return (fresh.length >= 4 ? fresh : sorted).slice(0, 8);
  }, [products, popular]);
  const promotions = useMemo(
    () =>
      products
        .filter((p) => getProductPricing(p).isPromo)
        .sort((a, b) => getProductPricing(b).discountPercent - getProductPricing(a).discountPercent)
        .slice(0, 8),
    [products],
  );

  const recentlyViewed = recentIds.map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];
  return (
    <div className="bg-white text-neutral-950">
      <div className="container mx-auto px-4 pb-16">
        {/* Recherche visible sur mobile (le header garde la sienne) */}
        <div className="relative z-30 flex items-stretch gap-2 pt-4 md:hidden">
          <div className="min-w-0 flex-1"><SearchBar /></div>
          <Link href="/products" aria-label="Filtrer les produits" className="apple-pressable flex min-h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-blue-600 text-white">
            <SlidersHorizontal className="h-5 w-5" aria-hidden />
          </Link>
        </div>
        {/* Chips catégories genre catalogue */}
        {categories.length > 0 && (
          <nav aria-label="Catégories rapides" className="mt-3 flex gap-2 overflow-x-auto pb-1 md:hidden">
            <Link href="/products" className="apple-pressable flex min-h-11 shrink-0 items-center rounded-full bg-brand-green-600 px-4 text-sm font-bold text-white">Tout</Link>
            {categories.map((c) => (
              <Link key={c.name} href={`/products?category=${encodeURIComponent(c.name)}`} className="apple-pressable flex min-h-11 shrink-0 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900">{c.name}</Link>
            ))}
          </nav>
        )}

        {/* Bannière simple et statique, produit réel */}
        <section className="mt-4 overflow-hidden rounded-[2rem] bg-brand-blue-600 text-white md:mt-8">
          <div className="grid items-center gap-5 p-5 sm:p-8 md:grid-cols-2 md:gap-10 md:p-12">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.25em] text-white/80">
                Sonko Shop
              </p>
              <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Nouveautés Sonko Shop
              </h1>
              <p className="mt-3 max-w-md text-base text-white/85">
                T-shirts, ensembles, joggings et sweats. Prix affichés en FCFA,
                commande facile sans créer de compte.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  href="/products"
                  className="apple-pressable flex min-h-12 items-center gap-2 rounded-full bg-brand-green-600 px-6 text-base font-bold text-white"
                >
                  Découvrir <ArrowRight className="h-5 w-5" aria-hidden />
                </Link>
                <Link
                  href="/categories"
                  className="apple-pressable flex min-h-12 items-center rounded-full border border-white/70 bg-transparent px-6 text-base font-bold text-white"
                >
                  Catégories
                </Link>
              </div>
              {products.length > 0 && (
                <p className="mt-4 text-sm font-semibold text-white/75">
                  {products.length} produit{products.length > 1 ? 's' : ''} en boutique
                </p>
              )}
            </div>
            <div>
              {isLoading && !heroProduct ? (
                <div className="aspect-square w-full rounded-3xl bg-neutral-100" aria-hidden />
              ) : heroProduct ? (
                <Link
                  href={productHref(heroProduct)}
                  className="block overflow-hidden rounded-3xl bg-white ring-1 ring-border"
                  aria-label={`Voir ${heroProduct.name?.trim() || 'ce produit'}`}
                >
                  <span className="relative block aspect-square w-full product-photo-bg">
                    <ProductImage
                      src={heroProduct.imageUrls[0]}
                      alt={heroProduct.name?.trim() || 'Produit Sonko Shop'}
                      width={1000}
                      cutoutWidth={600}
                      sizes="(max-width: 768px) 92vw, 520px"
                      className="object-contain"
                      priority
                    />
                  </span>
                  <span className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 truncate font-semibold">{heroProduct.name?.trim()}</span>
                    <span className="shrink-0 text-lg font-black text-brand-green-700">
                      {formatFCFA(getProductPricing(heroProduct).displayPrice)}
                    </span>
                  </span>
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        {hasError && products.length === 0 && (
          <section className="py-14 text-center">
            <PackageOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="font-semibold">Les produits n’ont pas pu se charger.</p>
            <p className="mt-1 text-sm text-muted-foreground">Vérifie ta connexion, puis réessaie.</p>
            <Link
              href="/products"
              className="mt-4 inline-flex min-h-12 items-center rounded-full bg-brand-blue-600 px-6 font-bold text-white"
            >
              Voir la boutique
            </Link>
          </section>
        )}

        {/* Vraies catégories, vides masquées */}
        {(isLoading || categories.length > 0) && (
          <section className="pt-10 md:pt-14">
            <SectionHeader title="Catégories" href="/categories" linkLabel="Tout voir" />
            {isLoading && categories.length === 0 ? (
              <LoadingGrid />
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:gap-4">
                {categories.map((category) => {
                  const Icon = category.name === 'T-shirts' ? Shirt : category.name === 'Ensembles' ? Layers : category.name.startsWith('Jogging') ? PersonStanding : Wind;
                  return (
                  <Link key={category.name} href={`/products?category=${encodeURIComponent(category.name)}`} className="apple-card flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-3xl bg-neutral-50 px-2 py-4 text-center ring-1 ring-border">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-blue-600 ring-1 ring-border"><Icon className="h-6 w-6" aria-hidden /></span>
                    <span className="text-xs font-bold leading-tight text-neutral-900 sm:text-sm">{category.name}</span>
                    <span className="text-[11px] font-semibold text-muted-foreground">{category.count} produit{category.count > 1 ? 's' : ''}</span>
                  </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Produits populaires */}
        {(isLoading || popular.length > 0) && (
          <section className="pt-10 md:pt-14">
            <SectionHeader
              title="Produits populaires"
              text="Une sélection de la boutique, prix affichés."
              href="/products"
              linkLabel="Voir tout"
            />
            {isLoading && popular.length === 0 ? <LoadingGrid /> : <ProductGrid products={popular} />}
          </section>
        )}

        {/* Nouveautés : derniers produits ajoutés, date réelle */}
        {newest.length > 0 && (
          <section className="pt-10 md:pt-14">
            <SectionHeader
              title="Nouveautés"
              text="Les derniers produits ajoutés à la boutique."
              href="/products?sort=newest"
              linkLabel="Voir tout"
            />
            <ProductGrid products={newest} />
          </section>
        )}

        {/* Promotions : seulement de vraies promos */}
        {promotions.length > 0 && (
          <section className="pt-10 md:pt-14">
            <SectionHeader
              title="Promotions"
              text="Des prix baissés pour de vrai, ancien prix barré."
              href="/products?promo=1"
              linkLabel="Voir tout"
            />
            <ProductGrid products={promotions} />
          </section>
        )}

        {recentlyViewed.length > 0 && (
          <section className="pt-10 md:pt-14">
            <SectionHeader title="Récemment vus" text="Les produits que tu as regardés sur ce téléphone." />
            <ProductGrid products={recentlyViewed.slice(0, 4)} />
          </section>
        )}

        {/* Pourquoi choisir Sonko Shop, sans fausse promesse */}
        <section className="pt-10 md:pt-14">
          <SectionHeader title="Pourquoi choisir Sonko Shop ?" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {[
              {
                icon: ShoppingBag,
                title: 'Commande sans compte',
                text: 'Choisis ton produit, remplis tes infos, c’est tout. Pas d’inscription.',
              },
              {
                icon: Truck,
                title: 'Livraison ou retrait',
                text: 'Livraison selon ta zone, ou retrait à la boutique. On confirme avec toi avant l’envoi.',
              },
              {
                icon: Smartphone,
                title: 'Paiement Wave',
                text: 'Paie par Wave, on confirme ta commande dès que l’argent est reçu.',
              },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-3xl border border-border bg-white p-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-green-50">
                  <Icon className="h-6 w-6 text-brand-green-700" aria-hidden />
                </span>
                <h3 className="mt-3 text-base font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-neutral-600">{text}</p>
              </div>
            ))}
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noreferrer"
              className="block rounded-3xl border border-border bg-white p-5"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-blue-50">
                <MessageCircle className="h-6 w-6 text-brand-blue-600" aria-hidden />
              </span>
              <h3 className="mt-3 text-base font-bold">Une question ? WhatsApp</h3>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">
                Écris-nous au <span className="font-bold text-brand-blue-600">78 451 36 33</span>, on te répond.
              </p>
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
