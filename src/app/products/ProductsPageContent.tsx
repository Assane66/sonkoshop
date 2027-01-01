'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { PackageOpen, Search, X } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import ProductFilters, {
  EMPTY_FILTERS,
  countActiveFilters,
  type ProductFilterState,
} from '@/components/ProductFilters';
import { db } from '@/lib/firebase';
import {
  categoryMatches,
  dedupeSizeLabels,
  getProductPricing,
  normalizeSizeLabel,
  isProductVisible,
  pickPopularProducts,
  productMatchesSearch,
  resolveCategoryName,
  sortProductsByNewest,
  summarizeCategories,
} from '@/lib/product-utils';
import type { Product, SiteCategory } from '@/types';

type SortKey = 'relevance' | 'newest' | 'price-asc' | 'price-desc' | 'name-asc';

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    const na = Number(a);
    const nb = Number(b);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return a.localeCompare(b, 'fr');
  });
}

function parseSort(value: string | null): SortKey {
  return value === 'newest' || value === 'price-asc' || value === 'price-desc' || value === 'name-asc'
    ? value
    : 'relevance';
}

/**
 * Liste produits simple et claire : recherche nom/catégorie, filtres
 * prix min/max, taille, disponibilité, tri récents/prix, et état sans
 * résultat avec alternatives populaires + effacement des filtres.
 */
export default function ProductsPageContent({
  initialCategories,
}: {
  initialCategories: SiteCategory[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const promoOnly = searchParams.get('promo') === '1';
  const categoryFromUrl = searchParams.get('category');
  const queryFromUrl = searchParams.get('q') || '';

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [search, setSearch] = useState(queryFromUrl);
  const [sortBy, setSortBy] = useState<SortKey>(() => parseSort(searchParams.get('sort')));
  const [filters, setFilters] = useState<ProductFilterState>(EMPTY_FILTERS);
  const [categoryApplied, setCategoryApplied] = useState(false);
  const expectedUrlCategory = useRef<string | null | undefined>(undefined);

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
        setAllProducts(fetched.filter(isProductVisible));
        setIsLoading(false);
      },
      (error) => {
        console.error('ProductsPage: Error fetching products:', error);
        setHasError(true);
        setIsLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  const categories = useMemo(() => summarizeCategories(allProducts), [allProducts]);

  // Catégorie d'URL résolue vers le nom réel en base (espaces, pluriels…),
  // appliquée une seule fois pour ne pas écraser les choix de l'utilisateur.
  useEffect(() => {
    if (allProducts.length === 0) return;
    if (expectedUrlCategory.current !== undefined && categoryFromUrl === expectedUrlCategory.current) return;
    if (!categoryFromUrl) {
      if (categoryApplied) {
        setFilters((prev) => ({ ...prev, categories: [] }));
      }
      return;
    }
    const resolved =
      resolveCategoryName(categoryFromUrl, [
        ...categories.map((c) => c.name),
        ...initialCategories.map((c) => c.name),
      ]) || decodeURIComponent(categoryFromUrl);
    setFilters((prev) => ({ ...prev, categories: [resolved] }));
    setCategoryApplied(true);
  }, [categoryFromUrl, categoryApplied, allProducts.length, categories, initialCategories]);

  const availableSizes = useMemo(() => {
    const pool = filters.categories.length > 0
      ? allProducts.filter((p) => p.category && filters.categories.some((c) => categoryMatches(p.category, c)))
      : allProducts;
    return sortSizes(dedupeSizeLabels(pool.flatMap((p) => p.sizes || [])));
  }, [allProducts, filters.categories]);
  const priceBounds = useMemo(() => {
    if (allProducts.length === 0) return null;
    const prices = allProducts.map((p) => getProductPricing(p).displayPrice);
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [allProducts]);

  const filteredProducts = useMemo(() => {
    let result = [...allProducts];
    if (promoOnly) result = result.filter((p) => getProductPricing(p).isPromo);
    if (search.trim()) result = result.filter((p) => productMatchesSearch(p, search));
    if (filters.categories.length > 0) {
      result = result.filter(
        (p) => p.category && filters.categories.some((c) => categoryMatches(p.category, c)),
      );
    }
    if (filters.sizes.length > 0) {
      result = result.filter((p) => dedupeSizeLabels(p.sizes || []).some((s) => filters.sizes.includes(normalizeSizeLabel(s))));
    }
    const min = filters.priceMin.trim() ? Number(filters.priceMin) : null;
    const max = filters.priceMax.trim() ? Number(filters.priceMax) : null;
    if (min !== null && !Number.isNaN(min)) {
      result = result.filter((p) => getProductPricing(p).displayPrice >= min);
    }
    if (max !== null && !Number.isNaN(max)) {
      result = result.filter((p) => getProductPricing(p).displayPrice <= max);
    }
    if (filters.availability === 'in-stock') result = result.filter((p) => p.stock > 0);
    if (filters.availability === 'out-of-stock') result = result.filter((p) => !(p.stock > 0));

    switch (sortBy) {
      case 'newest':
        return sortProductsByNewest(result);
      case 'price-asc':
        return result.sort(
          (a, b) => getProductPricing(a).displayPrice - getProductPricing(b).displayPrice,
        );
      case 'price-desc':
        return result.sort(
          (a, b) => getProductPricing(b).displayPrice - getProductPricing(a).displayPrice,
        );
      case 'name-asc':
        return result.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'fr'));
      default:
        if (promoOnly) {
          return result.sort(
            (a, b) => getProductPricing(b).discountPercent - getProductPricing(a).discountPercent,
          );
        }
        // Pertinence : vedettes puis sélection variée, le reste ensuite.
        const popularIds = pickPopularProducts(result, result.length).map((p) => p.id);
        const rank = new Map(popularIds.map((id, index) => [id, index]));
        return result.sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
    }
  }, [allProducts, promoOnly, search, filters, sortBy]);

  const popularAlternatives = useMemo(() => pickPopularProducts(allProducts, 4), [allProducts]);
  const hasActiveCriteria =
    countActiveFilters(filters) > 0 || search.trim().length > 0 || promoOnly;

  const syncCategoryUrl = (categories: string[]) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('promo');
    if (categories.length === 1) params.set('category', categories[0]);
    else params.delete('category');
    expectedUrlCategory.current = categories.length === 1 ? categories[0] : null;
    const qs = params.toString();
    router.replace(qs ? `/products?${qs}` : '/products', { scroll: false });
  };

  const applyFilters = (next: ProductFilterState) => {
    const normalized = { ...next, sizes: dedupeSizeLabels(next.sizes) };
    setFilters(normalized);
    if (JSON.stringify(normalized.categories) !== JSON.stringify(filters.categories)) {
      syncCategoryUrl(normalized.categories);
    }
  };

  const selectCategory = (category: string | null) => {
    applyFilters({ ...filters, categories: category ? [category] : [] });
  };

  const clearAll = () => {
    setFilters(EMPTY_FILTERS);
    setSearch('');
    setSortBy('relevance');
    expectedUrlCategory.current = null;
    if (promoOnly || categoryFromUrl || queryFromUrl) router.replace('/products');
  };

  const title = promoOnly
    ? 'Promotions'
    : filters.categories.length === 1
      ? filters.categories[0]
      : search.trim()
        ? `Résultats pour « ${search.trim()} »`
        : 'Tous les produits';

  return (
    <div className="bg-white text-neutral-950">
      <div className="container mx-auto px-4 pb-36 pt-6 md:pb-16 md:pt-10">
        <h1 className="break-words text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isLoading
            ? 'Chargement des produits…'
            : 'Prix affichés en FCFA, commande sans compte.'}
        </p>

        {/* Recherche nom / catégorie */}
        <div className="relative mt-5">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="text" inputMode="search" enterKeyHint="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un produit, une catégorie…"
            aria-label="Rechercher un produit ou une catégorie"
            className="apple-pressable min-h-12 w-full rounded-full border border-border bg-white py-3 pl-12 pr-12 text-base text-neutral-900 outline-none placeholder:text-muted-foreground focus:border-brand-green-600 focus:ring-2 focus:ring-brand-green-600/30"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Effacer la recherche"
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-neutral-600"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          )}
        </div>

        {/* Catégories rapides */}
        {categories.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <button
              type="button"
              aria-pressed={filters.categories.length === 0}
              onClick={() => selectCategory(null)}
              className={`flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-bold ${
                filters.categories.length === 0
                  ? 'border-brand-green-600 bg-brand-green-600 text-white'
                  : 'border-border bg-white text-neutral-800'
              }`}
            >
              Toutes
            </button>
            {categories.map((category) => {
              const active =
                filters.categories.length === 1 && filters.categories[0] === category.name;
              return (
                <button
                  key={category.name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectCategory(active ? null : category.name)}
                  className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-bold ${
                    active
                      ? 'border-brand-green-600 bg-brand-green-600 text-white'
                      : 'border-border bg-white text-neutral-800'
                  }`}
                >
                  {category.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-8">
          <aside className="w-full shrink-0 lg:w-72">
            <ProductFilters
              filters={filters}
              onChange={applyFilters}
              categories={categories}
              sizes={availableSizes}
              priceBounds={priceBounds}
            />
          </aside>

          <main className="min-w-0 flex-1">
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-neutral-600">Produits</p>
              <label className="flex items-center gap-2">
                <span className="text-sm font-semibold text-neutral-600">Trier</span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as SortKey)}
                  aria-label="Trier les produits"
                  className="apple-pressable min-h-12 rounded-full border border-border bg-white px-4 text-base font-semibold text-neutral-900 outline-none focus:border-brand-blue-600"
                >
                  <option value="relevance">Pertinence</option>
                  <option value="newest">Plus récents</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                  <option value="name-asc">Nom (A-Z)</option>
                </select>
              </label>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3" aria-hidden>
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="aspect-[3/4] rounded-3xl bg-neutral-100" />
                ))}
              </div>
            ) : hasError && allProducts.length === 0 ? (
              <div className="rounded-3xl border border-border px-6 py-14 text-center">
                <PackageOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden />
                <p className="font-semibold">Les produits n’ont pas pu se charger.</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Vérifie ta connexion, puis recharge la page.
                </p>
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div>
                <div className="rounded-3xl border border-border px-6 py-12 text-center">
                  <PackageOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden />
                  <p className="text-lg font-black">
                    {promoOnly && !search.trim() && countActiveFilters(filters) === 0
                      ? 'Aucune promotion en cours'
                      : 'Aucun résultat'}
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                    {promoOnly && !search.trim() && countActiveFilters(filters) === 0
                      ? 'Il n’y a pas de prix baissé en ce moment. Voici les produits populaires :'
                      : 'Aucun produit ne correspond à ta recherche et à tes filtres. Essaie d’élargir, ou regarde ces produits :'}
                  </p>
                  {hasActiveCriteria && (
                    <button
                      type="button"
                      onClick={clearAll}
                      className="apple-pressable mt-5 inline-flex min-h-12 items-center rounded-full bg-brand-green-600 px-6 font-bold text-white"
                    >
                      Effacer les filtres
                    </button>
                  )}
                </div>
                {popularAlternatives.length > 0 && (
                  <div className="mt-8">
                    <h2 className="mb-4 text-xl font-black tracking-tight">Produits populaires</h2>
                    <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
                      {popularAlternatives.map((product) => (
                        <ProductCard key={product.id} product={product} />
                      ))}
                    </div>
                    <Link
                      href="/categories"
                      className="apple-pressable mt-6 flex min-h-12 items-center justify-center rounded-full border border-brand-blue-600 px-6 font-bold text-brand-blue-600"
                    >
                      Voir les catégories
                    </Link>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
