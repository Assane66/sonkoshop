'use client';

import type { Product } from '@/types';
import Link from 'next/link';
import { ShoppingCart } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/hooks/use-toast';
import ProductImage from '@/components/ProductImage';
import FavoriteButton from '@/components/FavoriteButton';
import { formatFCFA, getProductPricing, productHref } from '@/lib/product-utils';

/**
 * Carte produit simple et claire (mobile d'abord) : grande photo
 * originale sans détourage, prix visible, bouton Ajouter hors du lien
 * (jamais de bouton imbriqué), zones tactiles d'au moins 44 px.
 * Aucun badge inventé : promo seulement si elle est réelle, pas de
 * promesse « 24h », pas d'étoiles ni d'avis.
 */
export default function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const { toast } = useToast();
  const { isPromo, displayPrice, originalPrice, discountPercent } = getProductPricing(product);
  const outOfStock = !(product.stock > 0);
  const sizes = (product.sizes || []).filter(Boolean);

  const hasSizes = sizes.length > 0;
  const handleAddToCart = () => {
    // Produit avec tailles : jamais d'ajout sans taille choisie.
    if (outOfStock || hasSizes) return;
    addToCart(product, 1, undefined);
    toast({
      title: 'Produit ajouté !',
      description: `${product.name?.trim()} a été ajouté à ton panier.`,
    });
  };

  return (
    <div className="apple-card relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-border bg-white">
      <FavoriteButton productId={product.id} className="absolute right-2 top-2 z-10" />
      <Link href={productHref(product)} className="block" aria-label={`Voir ${product.name?.trim() || 'ce produit'}`}>
        <span className="relative block aspect-square w-full overflow-hidden product-photo-bg">
          <ProductImage
            src={product.imageUrls?.[0] || ''}
            alt={product.name?.trim() || 'Produit Sonko Shop'}
            width={600}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
            className="object-contain"
            loading="lazy"
          />
          {isPromo && (
            <span className="absolute left-2 top-2 rounded-full bg-brand-blue-600 px-2.5 py-1 text-xs font-bold text-white">
              -{discountPercent}%
            </span>
          )}
          {outOfStock ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-neutral-900 px-2.5 py-1 text-xs font-bold text-white">
              Épuisé
            </span>
          ) : product.stock <= 3 ? (
            <span className="absolute bottom-2 left-2 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-brand-green-700 ring-1 ring-border">
              Plus que {product.stock}
            </span>
          ) : null}
        </span>
        <span className="block px-3 pt-3 sm:px-4">
          <span className="block truncate text-[11px] font-bold uppercase tracking-wider text-brand-blue-600">
            {product.category?.trim()}
          </span>
          <span className="mt-1 line-clamp-2 block min-h-[2.5rem] text-sm font-semibold leading-snug text-neutral-900 sm:text-base">
            {product.name?.trim()}
          </span>
          {sizes.length > 0 && (
            <span className="mt-1 block truncate text-xs text-muted-foreground">
              Tailles : {sizes.join(' · ')}
            </span>
          )}
          <span className="mt-2 flex flex-wrap items-baseline gap-x-2">
            <span className="rounded-full bg-brand-green-50 px-2.5 py-1 text-base font-black text-brand-green-700 sm:text-lg">
              {formatFCFA(displayPrice)}
            </span>
            {isPromo && originalPrice !== null && (
              <span className="text-sm text-muted-foreground line-through">
                {formatFCFA(originalPrice)}
              </span>
            )}
          </span>
        </span>
      </Link>
      <div className="mt-auto px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
        {hasSizes && !outOfStock ? (
          <Link
            href={productHref(product)}
            className="apple-pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-blue-600 px-4 text-sm font-bold text-white sm:text-base"
          >
            Choisir la taille
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={outOfStock}
            className="apple-pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-green-600 px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-neutral-300 disabled:text-neutral-600 sm:text-base"
          >
            <ShoppingCart className="h-5 w-5" aria-hidden />
            {outOfStock ? 'Épuisé' : 'Ajouter au panier'}
          </button>
        )}
      </div>
    </div>
  );
}
