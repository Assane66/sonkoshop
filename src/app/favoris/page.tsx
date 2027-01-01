'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, getDocs } from 'firebase/firestore';
import { CheckCircle2, Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { db } from '@/lib/firebase';
import type { Product } from '@/types';
import { useFavorites } from '@/context/FavoritesContext';
import { useCart } from '@/context/CartContext';
import ProductImage from '@/components/ProductImage';
import { formatFCFA, getProductPricing, isProductVisible, productHref } from '@/lib/product-utils';

/**
 * Favoris (phase 2) : page simple et statique, conservation locale
 * (FavoritesContext). Ajout au panier direct seulement sans taille ;
 * si une taille est requise, le bouton mène à la fiche pour la choisir.
 */
export default function FavorisPage() {
  const { favorites, favoritesReady, remove } = useFavorites();
  const { addToCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    setLoadError(false);
    getDocs(collection(db, 'products'))
      .then((snap) => {
        if (cancelled) return;
        setProducts(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() } as Product))
            .filter(isProductVisible),
        );
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  const favs = products.filter((p) => favorites.includes(p.id));
  const missingCount = loaded && !loadError ? favorites.length - favs.length : 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-36 pt-6 md:pb-10">
      <h1 className="text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
        Mes favoris
        {favoritesReady && favorites.length > 0 && (
          <span className="ml-2 text-base font-semibold text-muted-foreground">
            ({favorites.length})
          </span>
        )}
      </h1>

      {!favoritesReady || !loaded ? (
        <p className="mt-5 text-neutral-600">Chargement de tes favoris…</p>
      ) : loadError ? (
        <div className="mt-5 rounded-3xl border border-border bg-white p-6 text-center">
          <p className="font-bold text-neutral-950">Impossible de charger les produits.</p>
          <p className="mt-1 text-neutral-600">Vérifie ta connexion, puis réessaie.</p>
          <button
            type="button"
            onClick={() => setReloadCount((n) => n + 1)}
            className="apple-pressable mt-5 inline-flex min-h-12 items-center rounded-full bg-brand-blue-600 px-6 text-base font-bold text-white"
          >
            Réessayer
          </button>
        </div>
      ) : favs.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-border bg-white p-6 text-center sm:p-10">
          <Heart className="mx-auto h-12 w-12 text-brand-blue-600" aria-hidden />
          <p className="mt-4 text-lg font-bold text-neutral-950">Aucun favori pour le moment</p>
          <p className="mt-1 text-neutral-600">
            Touche le cœur sur un produit pour le garder ici, sur ton téléphone.
          </p>
          <Link
            href="/products"
            className="apple-pressable mt-6 inline-flex min-h-12 items-center rounded-full bg-brand-green-600 px-6 text-base font-bold text-white"
          >
            Voir les produits
          </Link>
        </div>
      ) : (
        <>
          {missingCount > 0 && (
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-brand-blue-50 px-4 py-3 text-sm font-semibold text-brand-blue-700">
              {missingCount} favori{missingCount > 1 ? 's' : ''} ne{' '}
              {missingCount > 1 ? 'sont' : 'est'} plus disponible{missingCount > 1 ? 's' : ''} dans
              la boutique.
              <button
                type="button"
                onClick={() => {
                  const visibleIds = new Set(favs.map((p) => p.id));
                  favorites.filter((id) => !visibleIds.has(id)).forEach(remove);
                }}
                className="inline-flex min-h-11 items-center font-bold underline"
              >
                Les retirer
              </button>
            </p>
          )}
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {favs.map((product) => {
              const pricing = getProductPricing(product);
              const outOfStock = !(product.stock > 0);
              const sizes = (product.sizes || []).map((s) => s?.trim()).filter(Boolean);
              return (
                <li
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-border bg-white"
                >
                  <Link
                    href={productHref(product)}
                    className="block"
                    aria-label={`Voir ${product.name?.trim() || 'ce produit'}`}
                  >
                    <span className="relative block aspect-square w-full overflow-hidden product-photo-bg">
                      <ProductImage
                        src={product.imageUrls?.[0] || ''}
                        alt={product.name?.trim() || 'Produit Sonko Shop'}
                        width={600}
                        sizes="(max-width: 640px) 50vw, 300px"
                        className="object-contain"
                        loading="lazy"
                      />
                    </span>
                    <span className="block px-3 pt-3 sm:px-4">
                      <span className="line-clamp-3 block min-h-[3.75rem] break-words sm:min-h-[2.5rem] text-sm font-semibold leading-snug text-neutral-900 sm:text-base">
                        {product.name?.trim()}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                        <span className="text-base font-black text-neutral-950 sm:text-lg">
                          {formatFCFA(pricing.displayPrice)}
                        </span>
                        {pricing.isPromo && pricing.originalPrice !== null && (
                          <span className="text-sm text-muted-foreground line-through">
                            {formatFCFA(pricing.originalPrice)}
                          </span>
                        )}
                      </span>
                      <span
                        className={`mt-1 block text-xs font-bold ${
                          outOfStock ? 'text-red-600' : 'text-brand-green-700'
                        }`}
                      >
                        {outOfStock ? 'Épuisé' : 'En stock'}
                      </span>
                    </span>
                  </Link>
                  <div className="mt-auto space-y-2 px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
                    {outOfStock ? (
                      <Link
                        href={productHref(product)}
                        className="apple-pressable flex min-h-12 w-full items-center justify-center rounded-full border border-neutral-300 bg-white px-3 text-sm font-bold text-neutral-900"
                      >
                        Voir la fiche
                      </Link>
                    ) : sizes.length > 0 ? (
                      <Link
                        href={productHref(product)}
                        className="apple-pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-green-600 px-3 text-sm font-bold text-white"
                      >
                        <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden />
                        Choisir la taille
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (addToCart(product, 1, undefined)) setAddedId(product.id);
                        }}
                        className="apple-pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-green-600 px-3 text-sm font-bold text-white"
                      >
                        <ShoppingCart className="h-5 w-5 shrink-0" aria-hidden />
                        Ajouter au panier
                      </button>
                    )}
                    {addedId === product.id && (
                      <p
                        role="status"
                        className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-brand-green-800"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                        Ajouté.
                        <Link href="/cart" className="inline-flex min-h-11 items-center font-bold text-brand-blue-600 underline">
                          Voir le panier
                        </Link>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(product.id)}
                      className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full px-3 text-sm font-bold text-red-600"
                    >
                      <Trash2 className="h-5 w-5" aria-hidden />
                      Retirer des favoris
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
