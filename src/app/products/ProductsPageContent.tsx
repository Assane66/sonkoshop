
'use client';

import { useState, useEffect } from 'react';
import ProductCard from '@/components/ProductCard';
import ProductFilters from '@/components/ProductFilters';
import type { Product, SiteCategory } from '@/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PackageOpen, Loader2, Flame, Truck, Heart } from 'lucide-react';
import { useFavorites } from '@/context/FavoritesContext';
import { db } from '@/lib/firebase';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { useSearchParams } from 'next/navigation';
import { categoryMatches, getProductPricing, isProductVisible, resolveCategoryName } from '@/lib/product-utils';

export default function ProductsPageContent({ initialCategories }: { initialCategories: SiteCategory[] }) {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortBy, setSortBy] = useState('relevance');
  const [activeFilters, setActiveFilters] = useState({
    categories: [] as string[],
    sizes: [] as string[],
    priceRange: [0, 100000] as [number, number],
  });
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const promoOnly = searchParams.get('promo') === '1';
  const { favoriteIds } = useFavorites();
  const [favoritesOnly, setFavoritesOnly] = useState(searchParams.get('favoris') === '1');

  // Fetch all products from Firestore
  useEffect(() => {
    setIsLoading(true);
    const productsCollection = collection(db, 'products');
    const q = query(productsCollection, orderBy('name', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedProducts: Product[] = snapshot.docs.map(doc => {
        const data = doc.data();
        let imageUrls: string[] = [];
        if (data.imageUrls && Array.isArray(data.imageUrls) && data.imageUrls.length > 0) {
          imageUrls = data.imageUrls;
        } else if (data.imageUrl && typeof data.imageUrl === 'string') {
          imageUrls = [data.imageUrl];
        }
        return {
          id: doc.id,
          name: data.name || 'Nom manquant',
          description: data.description || 'Description manquante',
          price: data.price || 0,
          category: data.category || 'Catégorie manquante',
          imageUrls: imageUrls,
          stock: data.stock || 0,
          sizes: data.sizes || [],
          featured: data.featured || false,
          imageAiHint: data.imageAiHint || '',
          promotionPrice: data.promotionPrice || null,
          isActive: data.isActive,
          isBonPlan: data.isBonPlan || false,
          slug: data.slug || '',
          videoUrl: data.videoUrl || undefined,
        } as Product;
      });
      setAllProducts(fetchedProducts.filter(isProductVisible));
      setIsLoading(false);
    }, (error) => {
      console.error("ProductsPage: Error fetching products:", error);
      toast({ variant: "destructive", title: "Erreur Produits", description: `Impossible de charger les produits: ${error.message}` });
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [toast]);

  // Catégorie d'URL résolue vers le nom réel en base : les données contiennent
  // des espaces en trop (« Chaussures », « Maillot ») et les liens utilisent
  // d'autres formes (« Maillots », « Équipements »). Sans résolution, le
  // filtre exact donnait « Aucun résultat ».
  const categoryFromUrl = searchParams.get('category');
  const resolvedCategory = categoryFromUrl
    ? resolveCategoryName(categoryFromUrl, [
        ...new Set(allProducts.map((p) => p.category).filter(Boolean)),
        ...initialCategories.map((c) => c.name),
      ]) || decodeURIComponent(categoryFromUrl)
    : null;

  useEffect(() => {
    if (resolvedCategory) {
      setActiveFilters(prev =>
        prev.categories.length === 1 && prev.categories[0] === resolvedCategory
          ? prev
          : { ...prev, categories: [resolvedCategory] },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedCategory]);

  // Apply filters and sorting
  useEffect(() => {
    let productsToFilter = [...allProducts];

    // Category filter (correspondance insensible casse/accents/espaces/pluriel)
    if (activeFilters.categories.length > 0) {
      productsToFilter = productsToFilter.filter(p =>
        p.category && activeFilters.categories.some((c) => categoryMatches(p.category, c))
      );
    }

    // Bons plans : promos réellement valides uniquement
    if (promoOnly) {
      productsToFilter = productsToFilter
        .filter(p => getProductPricing(p).isPromo)
        .sort((a, b) => getProductPricing(b).discountPercent - getProductPricing(a).discountPercent);
    }

    // Favoris (sauvegardés sur l'appareil du client)
    if (favoritesOnly) {
      productsToFilter = productsToFilter.filter(p => favoriteIds.includes(p.id));
    }

    // Size filter
    if (activeFilters.sizes.length > 0) {
      productsToFilter = productsToFilter.filter(p =>
        p.sizes && p.sizes.some((s: string) => activeFilters.sizes.includes(s))
      );
    }

    // Price range filter
    if (activeFilters.priceRange) {
      productsToFilter = productsToFilter.filter(p => {
        const currentPrice = getProductPricing(p).displayPrice;
        return currentPrice >= activeFilters.priceRange[0] && currentPrice <= activeFilters.priceRange[1];
      });
    }

    // Apply sorting
    const sortedProducts = [...productsToFilter].sort((a, b) => {
      const priceA = getProductPricing(a).displayPrice;
      const priceB = getProductPricing(b).displayPrice;

      switch (sortBy) {
        case 'price-asc':
          return priceA - priceB;
        case 'price-desc':
          return priceB - priceA;
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'name-desc':
          return b.name.localeCompare(a.name);
        case 'newest':
          return 0; // Would need createdAt field
        case 'relevance':
        default:
          return 0;
      }
    });

    setFilteredProducts(sortedProducts);
  }, [activeFilters, allProducts, sortBy, promoOnly, favoritesOnly, favoriteIds]);

  const handleFilterChange = (filters: any) => {
    setActiveFilters(filters);
  };

  if (isLoading && allProducts.length === 0) {
    return (
      <div className="page-immersive container mx-auto px-4 py-24 text-center">
        <div className="flex flex-col items-center justify-center">
          <Loader2 className="mb-4 h-12 w-12 animate-spin text-brand-blue-600" />
          <p className="text-sm font-extrabold uppercase tracking-[0.25em] text-muted-foreground">Chargement des produits...</p>
        </div>
      </div>
    );
  }

  const pageTitle = promoOnly ? 'Bons Plans' : resolvedCategory ? resolvedCategory.trim() : 'Nos Produits';
  const pageKicker = promoOnly ? 'Promotions en cours' : resolvedCategory ? 'Catégorie' : 'Boutique Sonko Shop';

  return (
    <div className="page-immersive min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6 md:py-10">
        {/* Bandeau titre immersif, même scène sombre que l'accueil */}
        <div className="immersive-hero-band mb-6 px-5 py-8 sm:mb-10 sm:px-6 sm:py-10 md:px-12 md:py-14">
          <div
            aria-hidden
            className="text-outline pointer-events-none absolute -bottom-8 right-2 select-none whitespace-nowrap text-[7rem] font-black leading-none tracking-tight opacity-40 md:text-[10rem]"
          >
            SONKO
          </div>
          <div className="relative">
            <p className="band-kicker mb-3 flex items-center gap-2">
              {promoOnly && <Flame className="h-4 w-4" />}
              {pageKicker}
            </p>
            <h1 className="mb-4 break-words text-4xl font-black uppercase leading-[0.95] tracking-tight sm:text-5xl md:text-7xl">
              {pageTitle}
            </h1>
            <p className="max-w-2xl text-base text-white/70 md:text-lg">
              {promoOnly
                ? 'Toutes les promotions en cours, plus grosse réduction d\'abord.'
                : 'Découvrez notre collection complète de vêtements et équipements sportifs de qualité premium.'}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-bold backdrop-blur-sm">
                {filteredProducts.length} produit{filteredProducts.length > 1 ? 's' : ''}
              </span>
              <span className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm font-bold backdrop-blur-sm">
                <Truck className="h-4 w-4 text-brand-green-400" />
                Commandé avant 17h, livré demain à Dakar
              </span>
              <button
                type="button"
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly(v => !v)}
                className={`flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-bold backdrop-blur-sm transition-colors ${favoritesOnly ? 'border-brand-green-400 bg-brand-green-600 text-white' : 'border-white/20 bg-white/10 text-white hover:bg-white/20'}`}
              >
                <Heart className={`h-4 w-4 ${favoritesOnly ? 'fill-white' : 'text-brand-green-400'}`} />
                Mes favoris{favoriteIds.length > 0 ? ` (${favoriteIds.length})` : ''}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 lg:flex-row lg:gap-8">
          {/* Sidebar Filters (sticky desktop porté par ProductFilters) */}
          <aside className="w-full flex-shrink-0 lg:w-72">
            <ProductFilters
              onFilterChange={handleFilterChange}
              initialCategory={resolvedCategory}
              initialCategories={initialCategories}
              fallbackCategories={[...new Set(allProducts.map((p) => p.category).filter(Boolean))].sort()}
            />
          </aside>

          {/* Products Grid */}
          <main className="flex-1 min-w-0">
            {/* Top Bar: Results Count & Sorting */}
            {!isLoading && filteredProducts.length > 0 && (
              <div className="mb-5 flex flex-col items-stretch justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-4 sm:mb-8 sm:px-5 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.25)] sm:flex-row sm:items-center">
                <p className="flex items-baseline gap-2 text-sm text-muted-foreground">
                  <span className="text-2xl font-black leading-none tracking-tight text-neutral-950">{filteredProducts.length}</span>
                  produit{filteredProducts.length > 1 ? 's' : ''} trouvé{filteredProducts.length > 1 ? 's' : ''}
                </p>

                <div className="flex items-center gap-3">
                  <span className="shrink-0 text-[0.7rem] font-extrabold uppercase tracking-[0.2em] text-muted-foreground">Trier par</span>
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger className="h-11 w-full min-w-0 flex-1 sm:w-48 sm:flex-none rounded-full border-neutral-950/15 font-semibold transition-colors hover:border-neutral-950/40 focus:ring-brand-blue-600">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="relevance">Pertinence</SelectItem>
                      <SelectItem value="newest">Plus récent</SelectItem>
                      <SelectItem value="price-asc">Prix: bas à haut</SelectItem>
                      <SelectItem value="price-desc">Prix: haut à bas</SelectItem>
                      <SelectItem value="name-asc">Nom (A-Z)</SelectItem>
                      <SelectItem value="name-desc">Nom (Z-A)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Empty States */}
            {(!isLoading && allProducts.length === 0) ? (
              <div className="glass-card animate-fade-up px-6 py-20 text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-brand-blue-600/10">
                  <PackageOpen className="h-8 w-8 text-brand-blue-600" />
                </div>
                <p className="mb-2 text-3xl font-black tracking-tight text-foreground">Aucun produit disponible</p>
                <p className="text-muted-foreground">La boutique sera bientôt approvisionnée</p>
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3 2xl:grid-cols-4">
                {filteredProducts.map((product, i) => (
                  <div
                    key={product.id}
                    className="stagger-item"
                    style={{ animationDelay: `${(i % 12) * 40}ms` }}
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-card animate-fade-up px-6 py-20 text-center">
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-brand-blue-600/10">
                  <PackageOpen className="h-8 w-8 text-brand-blue-600" />
                </div>
                <p className="mb-2 text-3xl font-black tracking-tight text-foreground">{favoritesOnly ? 'Aucun favori pour le moment' : 'Aucun résultat'}</p>
                <p className="mb-4 text-muted-foreground">{favoritesOnly ? 'Touchez le cœur sur un produit pour le garder ici.' : 'Aucun produit ne correspond à vos critères'}</p>
                {(activeFilters.categories.length > 0 || activeFilters.sizes.length > 0) && (
                  <p className="text-sm font-medium text-muted-foreground">
                    Essayez d'élargir votre recherche ou de modifier vos filtres
                  </p>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
