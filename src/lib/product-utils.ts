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

/** Texte normalisé sans accents, pour les détections par mots-clés. */
function normalizeText(value: string): string {
  return (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Raisons pour lesquelles un produit est « cassé » et ne doit pas être
 * montré aux clients : pas d'image, prix absent/nul, nom vide ou de test.
 * La rupture de stock (stock = 0) n'est PAS un défaut : le produit reste
 * visible avec son badge « Épuisé ».
 */
export function productIssues(
  product: Pick<Product, 'name' | 'price' | 'imageUrls'>,
): string[] {
  const issues: string[] = [];
  const name = (product.name || '').trim();
  if (name.length < 2) issues.push('nom manquant');
  else if (/^(test|produit test|demo|exemple|nom manquant|sans nom|a supprimer|xxx+|aaa+)$/i.test(normalizeText(name))) {
    issues.push('nom de test');
  }
  if (typeof product.price !== 'number' || !(product.price > 0)) issues.push('prix manquant');
  const images = (product.imageUrls || []).filter(
    (url) => typeof url === 'string' && url.trim() && !url.includes('placehold.co'),
  );
  if (images.length === 0) issues.push('image manquante');
  return issues;
}

export function isProductBroken(
  product: Pick<Product, 'name' | 'price' | 'imageUrls'>,
): boolean {
  return productIssues(product).length > 0;
}

/** Visible par les clients : actif ET pas cassé. */
export function isProductVisible(
  product: Pick<Product, 'isActive' | 'name' | 'price' | 'imageUrls'>,
): boolean {
  return isProductActive(product) && !isProductBroken(product);
}

/**
 * Maillot floquable : le mot « maillot » dans la catégorie ou le nom,
 * mais jamais un t-shirt (les t-shirts ne se floquent pas, règle boutique).
 */
export function isJerseyProduct(product: Pick<Product, 'name' | 'category'>): boolean {
  const text = normalizeText(`${product.category || ''} ${product.name || ''}`);
  if (/t-?shirt|tee-?shirt/.test(text)) return false;
  return /maillot/.test(text);
}

/**
 * Haut portable par le personnage d'essayage : maillots, t-shirts,
 * chemises, polos, sweats, blousons, hauts de survêtement, ensembles.
 * Exclus : chaussures, crampons, baskets, ballons, gants, shorts,
 * pantalons et équipements.
 */
export function isWearableTopProduct(product: Pick<Product, 'name' | 'category'>): boolean {
  const text = normalizeText(`${product.category || ''} ${product.name || ''}`);
  if (/chaussure|crampon|basket|ballon|gant|short|pantalon|equipement|medaille|chaussette|casquette/.test(text)) {
    return false;
  }
  return /maillot|t-?shirt|chemise|polo|sweat|hoodie|blouson|veste|survetement|ensemble|haut/.test(text);
}

/** Lien public d'un produit, toujours avec un slug propre (repli sur l'id). */
export function productHref(product: Pick<Product, 'id' | 'slug' | 'name'>): string {
  const slug = product.slug ? normalizeSlug(product.slug) : '';
  return `/products/${slug || generateSlug(product.name || '') || product.id}`;
}
