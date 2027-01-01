'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { Clock, PackageOpen, Search, Trash2, X } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useDebounce } from '@/hooks/use-debounce';
import ProductImage from '@/components/ProductImage';
import {
  formatFCFA,
  getProductPricing,
  isProductVisible,
  normalizeSearchText,
  pickPopularProducts,
  productHref,
  productMatchesSearch,
  summarizeCategories,
} from '@/lib/product-utils';
import type { Product, SiteCategory } from '@/types';

interface SearchBarProps {
  onResultClick?: () => void;
  isSheet?: boolean;
  categories?: SiteCategory[];
}

const HISTORY_KEY = 'sonko-search-history';
const HISTORY_MAX = 6;

function readHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string').slice(0, HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

/**
 * Recherche instantanée : suggestions produits + catégories dès la
 * frappe (sans tenir compte des accents), historique récent gardé sur
 * l'appareil, et alternatives populaires quand rien ne correspond.
 * Entrée = page produits filtrée (/products?q=…).
 */
export default function SearchBar({ onResultClick, isSheet = false }: SearchBarProps) {
  const router = useRouter();
  const [term, setTerm] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const debouncedTerm = useDebounce(term, 150);
  const searching = normalizeSearchText(debouncedTerm).length > 0;

  useEffect(() => {
    setHistory(readHistory());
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
        setLoaded(true);
      },
      (error) => {
        console.error('Search error:', error);
        setLoaded(true);
      },
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!isOpen || isSheet) return;
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSheet]);

  const saveHistory = (value: string) => {
    const clean = value.trim();
    if (clean.length < 2) return;
    setHistory((prev) => {
      const next = [clean, ...prev.filter((h) => normalizeSearchText(h) !== normalizeSearchText(clean))].slice(0, HISTORY_MAX);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        /* historique optionnel */
      }
      return next;
    });
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      window.localStorage.removeItem(HISTORY_KEY);
    } catch {
      /* historique optionnel */
    }
  };

  const results = useMemo(
    () => (searching ? products.filter((p) => productMatchesSearch(p, debouncedTerm)).slice(0, 8) : []),
    [products, debouncedTerm, searching],
  );
  const categoryResults = useMemo(() => {
    if (!searching) return [];
    const needle = normalizeSearchText(debouncedTerm);
    return summarizeCategories(products)
      .filter((c) => normalizeSearchText(c.name).includes(needle))
      .slice(0, 4);
  }, [products, debouncedTerm, searching]);
  const popular = useMemo(() => pickPopularProducts(products, 4), [products]);
  const noResult = searching && loaded && results.length === 0 && categoryResults.length === 0;

  const closeAndNotify = () => {
    saveHistory(term);
    setTerm('');
    setIsOpen(false);
    onResultClick?.();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = term.trim();
    saveHistory(clean);
    setIsOpen(false);
    onResultClick?.();
    router.push(clean ? `/products?q=${encodeURIComponent(clean)}` : '/products');
  };

  const productRow = (product: Product) => (
    <Link
      key={product.id}
      href={productHref(product)}
      onClick={closeAndNotify}
      className="flex min-h-[56px] items-center gap-3 rounded-2xl px-2 py-2 hover:bg-neutral-100"
    >
      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-neutral-50">
        <ProductImage
          src={product.imageUrls?.[0] || ''}
          alt=""
          width={600}
          sizes="48px"
          className="object-contain"
          loading="lazy"
          originalOnly
        />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-neutral-900">{product.name?.trim()}</span>
        <span className="block text-xs text-muted-foreground">{product.category?.trim()}</span>
      </span>
      <span className="shrink-0 text-sm font-black text-brand-green-700">
        {formatFCFA(getProductPricing(product).displayPrice)}
      </span>
    </Link>
  );

  const panel = (
    <div className="max-h-[70vh] overflow-y-auto p-3">
      {!searching && history.length > 0 && (
        <div className="mb-2">
          <div className="flex items-center justify-between px-2">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Recherches récentes</p>
            <button
              type="button"
              onClick={clearHistory}
              className="flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-brand-blue-600"
            >
              <Trash2 className="h-4 w-4" aria-hidden /> Effacer
            </button>
          </div>
          <div className="flex flex-wrap gap-2 px-2 pb-1">
            {history.map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => setTerm(entry)}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 text-sm font-semibold text-neutral-800"
              >
                <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
                {entry}
              </button>
            ))}
          </div>
        </div>
      )}

      {!searching && popular.length > 0 && (
        <div>
          <p className="px-2 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Produits populaires
          </p>
          <div>{popular.map(productRow)}</div>
        </div>
      )}

      {!searching && popular.length === 0 && history.length === 0 && (
        <p className="px-2 py-4 text-sm text-muted-foreground">
          Tape un nom de produit ou une catégorie, par exemple « ensemble » ou « t-shirt ».
        </p>
      )}

      {searching && categoryResults.length > 0 && (
        <div className="mb-2">
          <p className="px-2 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Catégories</p>
          {categoryResults.map((category) => (
            <Link
              key={category.name}
              href={`/products?category=${encodeURIComponent(category.name)}`}
              onClick={closeAndNotify}
              className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl px-3 py-2 hover:bg-neutral-100"
            >
              <span className="font-semibold text-neutral-900">{category.name}</span>
              <span className="text-sm text-muted-foreground">
                {category.count} produit{category.count > 1 ? 's' : ''}
              </span>
            </Link>
          ))}
        </div>
      )}

      {searching && results.length > 0 && (
        <div>
          <p className="px-2 pb-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">Produits</p>
          <div>{results.map(productRow)}</div>
          <Link
            href={`/products?q=${encodeURIComponent(term.trim())}`}
            onClick={closeAndNotify}
            className="mt-1 flex min-h-12 items-center justify-center rounded-full bg-brand-blue-600 px-4 text-sm font-bold text-white"
          >
            Voir tous les résultats
          </Link>
        </div>
      )}

      {noResult && (
        <div>
          <div className="px-2 py-3 text-center">
            <PackageOpen className="mx-auto mb-2 h-8 w-8 text-muted-foreground" aria-hidden />
            <p className="text-sm font-semibold text-neutral-900">
              Aucun résultat pour « {debouncedTerm.trim()} »
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Essaie un autre mot, ou regarde ces produits :
            </p>
          </div>
          <div>{popular.map(productRow)}</div>
          <Link
            href="/products"
            onClick={closeAndNotify}
            className="mt-1 flex min-h-12 items-center justify-center rounded-full border border-brand-blue-600 px-4 text-sm font-bold text-brand-blue-600"
          >
            Voir tous les produits
          </Link>
        </div>
      )}
    </div>
  );

  const form = (
    <form onSubmit={submit} role="search" className="relative w-full">
      <Search
        className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        type="search"
        value={term}
        onChange={(event) => {
          setTerm(event.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        autoFocus={isSheet}
        placeholder="Rechercher un produit, une catégorie…"
        aria-label="Rechercher un produit ou une catégorie"
        className="min-h-12 w-full rounded-full border border-border bg-white py-3 pl-12 pr-12 text-base text-neutral-900 outline-none placeholder:text-muted-foreground focus:border-brand-green-600 focus:ring-2 focus:ring-brand-green-600/30"
      />
      {term && (
        <button
          type="button"
          onClick={() => setTerm('')}
          aria-label="Effacer la recherche"
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-neutral-600"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      )}
    </form>
  );

  if (isSheet) {
    return (
      <div ref={rootRef} className="space-y-3">
        {form}
        <div className="rounded-3xl bg-white text-neutral-900">{panel}</div>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative w-full">
      {form}
      {isOpen && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-3xl border border-border bg-white shadow-xl">
          {panel}
        </div>
      )}
    </div>
  );
}
