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

/** Libellé taille cohérent côté client, sans modifier les données. */
export function normalizeSizeLabel(size: string): string {
  const clean = (size || '').trim().toUpperCase().replace(/\s+/g, '');
  const aliases: Record<string, string> = {
    XXL: '2XL',
    XXXL: '3XL',
    XXXXL: '4XL',
    '2XL': '2XL',
    '3XL': '3XL',
    '4XL': '4XL',
  };
  return aliases[clean] || clean;
}

export function dedupeSizeLabels(sizes: Array<string | null | undefined>): string[] {
  return [...new Set(sizes.map((size) => normalizeSizeLabel(size || '')).filter(Boolean))];
}

export function formatFCFA(amount: number): string {
  // Groupement manuel avec une espace normale : l'espace fine insécable de
  // toLocaleString('fr-FR') peut sembler absente selon la police (« 7000 »).
  const grouped = String(Math.round(Math.abs(amount || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${amount < 0 ? '-' : ''}${grouped} FCFA`;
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
 * Haut vestimentaire (section FIT de l'accueil) : maillots, t-shirts,
 * chemises, polos, sweats, blousons, hauts de survêtement, ensembles.
 * Exclus : chaussures, crampons, baskets, ballons, gants, shorts,
 * pantalons et équipements.
 */
export function isClothingTopProduct(product: Pick<Product, 'name' | 'category'>): boolean {
  const text = normalizeText(`${product.category || ''} ${product.name || ''}`);
  if (/chaussure|crampon|basket|ballon|gant|short|pantalon|equipement|medaille|chaussette|casquette/.test(text)) {
    return false;
  }
  return /maillot|t-?shirt|chemise|polo|sweat|hoodie|blouson|veste|survetement|ensemble|haut/.test(text);
}

/**
 * Clé de comparaison d'une catégorie : sans accents, minuscules, espaces
 * resserrés et pluriel simple retiré. Indispensable car les données réelles
 * contiennent des espaces en trop (« Chaussures », « Maillot »,
 * « trophée  ») et les liens utilisent d'autres formes (« Maillots »).
 */
export function normalizeCategoryKey(value: string): string {
  return normalizeText(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => (word.length > 3 && /[sx]$/.test(word) ? word.slice(0, -1) : word))
    .join(' ');
}

const CATEGORY_ALIASES: Record<string, string> = {
  equipement: 'equipement sportif',
  sport: 'equipement sportif',
  vetement: 'mode',
  trophee: 'trophee',
};

/** Clé canonique d'une catégorie, alias connus résolus. */
export function canonicalCategoryKey(value: string): string {
  const key = normalizeCategoryKey(value);
  return CATEGORY_ALIASES[key] || key;
}

/** Deux noms de catégorie désignent-ils la même catégorie réelle ? */
export function categoryMatches(productCategory: string, selectedCategory: string): boolean {
  if (!productCategory || !selectedCategory) return false;
  return canonicalCategoryKey(productCategory) === canonicalCategoryKey(selectedCategory);
}

/**
 * Résout un nom de catégorie venu d'une URL vers le nom réel présent dans
 * les données (ex. « Maillots » -> « Maillot », « Équipements » ->
 * « Équipements sportifs »). Retourne null si aucune correspondance.
 */
export function resolveCategoryName(input: string, available: string[]): string | null {
  if (!input) return null;
  const wanted = canonicalCategoryKey(decodeURIComponent(input));
  const match = available.find((name) => canonicalCategoryKey(name) === wanted);
  return match ?? null;
}

/** Libellé propre d'une catégorie réelle, pour les chips et filtres. */
export function prettyCategoryLabel(name: string): string {
  const trimmed = (name || '').trim().replace(/\s+/g, ' ');
  const labels: Record<string, string> = {
    maillot: 'Maillots',
    ballon: 'Ballons',
    trophee: 'Trophées',
    pantalon: 'Pantalons',
    'equipement sportif': 'Équipements sportifs',
  };
  const mapped = labels[normalizeCategoryKey(trimmed)];
  if (mapped) return mapped;
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

/**
 * Vraie chaussure/crampon : exclut les accessoires mal classés dans la
 * catégorie Chaussures (sac à chaussures, ballon, médaille, gants…).
 */
export function isShoeProduct(product: Pick<Product, 'name' | 'category'>): boolean {
  const name = normalizeText(product.name || '');
  if (/sac|ballon|medaille|gant|chaussette|protege|bande|trophee/.test(name)) return false;
  if (/crampon|basket|sneaker|chaussure/.test(name)) return true;
  return canonicalCategoryKey(product.category || '') === 'chaussure';
}

/** Lien public d'un produit, toujours avec un slug propre (repli sur l'id). */
export function productHref(product: Pick<Product, 'id' | 'slug' | 'name'>): string {
  const slug = product.slug ? normalizeSlug(product.slug) : '';
  return `/products/${slug || generateSlug(product.name || '') || product.id}`;
}

/**
 * Clé compacte d'un slug ou d'un nom : alphanumérique seul, sans tirets,
 * espaces ni accents. « …-2025-2026 » et « …-20252026 » donnent la même clé.
 */
export function compactSlugKey(value: string): string {
  return normalizeSlug(value || '').replace(/[^a-z0-9]/g, '');
}

/**
 * Retrouve le produit réel derrière un slug d'URL ou de lien bannière, en
 * tolérant l'historique des données. Ordre strict, du plus sûr au plus
 * tolérant : slug exact, slug normalisé, id Firestore, slug généré du nom,
 * puis correspondance compacte exacte (sans tirets) sur slug ou nom.
 * La correspondance compacte n'est acceptée que si elle désigne UN seul
 * produit : en cas d'ambiguïté (doublons type 2026-2027 / 20262027),
 * on renvoie null plutôt qu'un mauvais produit.
 */
export function resolveProductBySlug<T extends Pick<Product, 'id' | 'slug' | 'name'>>(
  products: T[],
  slug: string,
): T | null {
  const wanted = normalizeSlug(slug || '');
  if (!wanted) return null;
  const exact =
    products.find((p) => p.slug === slug) ||
    products.find((p) => p.slug && normalizeSlug(p.slug) === wanted) ||
    products.find((p) => p.id === slug) ||
    products.find((p) => generateSlug(p.name || '') === wanted);
  if (exact) return exact;

  const wantedKey = compactSlugKey(slug);
  if (!wantedKey) return null;
  const compactMatches = products.filter(
    (p) =>
      (p.slug && compactSlugKey(p.slug) === wantedKey) ||
      compactSlugKey(p.name || '') === wantedKey,
  );
  return compactMatches.length === 1 ? compactMatches[0] : null;
}

/** Texte normalisé sans accents, pour la recherche (nom, catégorie…). */
export function normalizeSearchText(value: string): string {
  return normalizeText(value || '').trim().replace(/\s+/g, ' ');
}

/** Recherche simple : chaque mot cherché doit apparaître (sans accents). */
export function productMatchesSearch(
  product: Pick<Product, 'name' | 'category' | 'description'>,
  query: string,
): boolean {
  const words = normalizeSearchText(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalizeSearchText(
    `${product.name || ''} ${product.category || ''} ${product.description || ''}`,
  );
  return words.every((word) => haystack.includes(word));
}

/** Horodatage d'ajout en millisecondes, 0 si absent ou illisible. */
export function productCreatedAtValue(product: Pick<Product, 'createdAt'>): number {
  const value = product.createdAt;
  if (!value) return 0;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value.toDate === 'function') {
    const time = value.toDate().getTime();
    return Number.isNaN(time) ? 0 : time;
  }
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return 0;
}

/** Plus récents d'abord (date réelle), nom en départage stable. */
export function sortProductsByNewest<T extends Pick<Product, 'createdAt' | 'name'>>(
  products: T[],
): T[] {
  return [...products].sort(
    (a, b) =>
      productCreatedAtValue(b) - productCreatedAtValue(a) ||
      (a.name || '').localeCompare(b.name || '', 'fr'),
  );
}

/** Vraies familles de la boutique, dans l'ordre d'affichage voulu. */
export const CATEGORY_ORDER = [
  'T-shirts',
  'Ensembles',
  'Jogging et Pantalons',
  'Sweats',
  'Maillots',
  'Shorts',
  'Accessoires',
  'Équipements sportifs',
];

export function categoryOrderIndex(name: string): number {
  const index = CATEGORY_ORDER.findIndex((entry) => categoryMatches(entry, name));
  return index === -1 ? 99 : index;
}

export interface CategorySummary {
  name: string;
  count: number;
  image: string;
}

/**
 * Catégories réellement présentes dans les produits visibles, avec
 * compteur et photo d'un produit. Les catégories vides n'apparaissent pas.
 */
export function summarizeCategories(products: Product[]): CategorySummary[] {
  const byCategory = new Map<string, Product[]>();
  for (const product of products) {
    const name = product.category?.trim();
    if (!name) continue;
    byCategory.set(name, [...(byCategory.get(name) || []), product]);
  }
  return [...byCategory.entries()]
    .map(([name, items]) => ({
      name,
      count: items.length,
      image: items.find((p) => p.imageUrls?.[0])?.imageUrls[0] || '',
    }))
    .sort(
      (a, b) =>
        categoryOrderIndex(a.name) - categoryOrderIndex(b.name) ||
        a.name.localeCompare(b.name, 'fr'),
    );
}

/**
 * Sélection « populaires » honnête : produits vedettes marqués en admin
 * d'abord ; à défaut, sélection variée en stock (une par catégorie à
 * tour de rôle) plutôt que de prétendre à des ventes non mesurées.
 */
export function pickPopularProducts(
  products: Product[],
  limit: number,
  excludeIds: Set<string> = new Set(),
): Product[] {
  const pool = products.filter((p) => p.imageUrls?.[0] && !excludeIds.has(p.id));
  const inStock = pool.filter((p) => p.stock > 0);
  const base = inStock.length > 0 ? inStock : pool;
  const featured = base.filter((p) => p.featured);
  const picked: Product[] = [];
  const seen = new Set<string>();
  for (const product of featured) {
    if (picked.length >= limit) break;
    picked.push(product);
    seen.add(product.id);
  }
  if (picked.length < limit) {
    const byCategory = new Map<string, Product[]>();
    for (const product of sortProductsByNewest(base)) {
      if (seen.has(product.id)) continue;
      const key = product.category?.trim() || 'Autres';
      byCategory.set(key, [...(byCategory.get(key) || []), product]);
    }
    const queues = [...byCategory.entries()]
      .sort((a, b) => categoryOrderIndex(a[0]) - categoryOrderIndex(b[0]))
      .map(([, items]) => items);
    let added = true;
    while (picked.length < limit && added) {
      added = false;
      for (const queue of queues) {
        const next = queue.shift();
        if (next) {
          picked.push(next);
          added = true;
          if (picked.length >= limit) break;
        }
      }
    }
  }
  return picked.slice(0, limit);
}
