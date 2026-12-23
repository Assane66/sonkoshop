import type { Product } from '@/types';

/**
 * Slug propre et stable : minuscules, sans accents, sans tiret au début
 * ou à la fin, tirets simples entre les mots.
 * Ex. "  Crampon Nike (Jaune & Noir) " -> "crampon-nike-jaune-noir"
 */
export function generateSlug(name: string): string {
  return (name || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // accents
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

/** Normalise un slug venu d'une URL ou de la base pour comparaison. */
export function normalizeSlug(value: string): string {
  return generateSlug(decodeURIComponent(value || ''));
}

/**
 * Un produit est visible publiquement sauf s'il a été explicitement
 * désactivé. Les anciens produits sans champ isActive restent actifs.
 */
export function isProductActive(product: Pick<Product, 'isActive'>): boolean {
  return product.isActive !== false;
}

export interface ProductPricing {
  /** Prix payé par le client. */
  displayPrice: number;
  /** Ancien prix barré, seulement si la promo est réelle et cohérente. */
  originalPrice: number | null;
  /** Pourcentage de réduction (0 si pas de promo valide). */
  discountPercent: number;
  isPromo: boolean;
}

/**
 * Promo valide uniquement si 0 < promotionPrice < price.
 * Évite les badges incohérents (ex. -40 % avec prix = ancien prix).
 */
export function getProductPricing(
  product: Pick<Product, 'price' | 'promotionPrice'>,
): ProductPricing {
  const price = typeof product.price === 'number' && product.price > 0 ? product.price : 0;
  const promo = product.promotionPrice;
  const isPromo =
    typeof promo === 'number' && promo > 0 && price > 0 && promo < price;
  if (!isPromo) {
    return { displayPrice: price, originalPrice: null, discountPercent: 0, isPromo: false };
  }
  const discountPercent = Math.round(((price - promo) / price) * 100);
  // Une réduction qui s'arrondit à 0 % n'est pas affichée comme promo.
  if (discountPercent <= 0) {
    return { displayPrice: price, originalPrice: null, discountPercent: 0, isPromo: false };
  }
  return { displayPrice: promo, originalPrice: price, discountPercent, isPromo: true };
}

export function formatFCFA(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('fr-FR')} FCFA`;
}

/** Lien public d'un produit, toujours avec un slug propre (repli sur l'id). */
export function productHref(product: Pick<Product, 'id' | 'slug' | 'name'>): string {
  const slug = product.slug ? normalizeSlug(product.slug) : '';
  return `/products/${slug || generateSlug(product.name || '') || product.id}`;
}
