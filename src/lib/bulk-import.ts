import { generateSlug } from './product-utils';

/** Familles réelles de Sonko Shop, dans l'ordre voulu par Lélé. */
export const BULK_IMPORT_CATEGORIES = [
  'T-shirts',
  'Ensembles',
  'Maillots',
  'Shorts',
  'Jogging et Pantalons',
  'Sweats',
  'Accessoires',
  'Équipements sportifs',
] as const;

export const BULK_SIZE_CHIPS = ['S', 'M', 'L', 'XL', '2XL', '3XL'] as const;

/** Empreinte légère d'un fichier : même photo choisie deux fois = même clé. */
export function fileFingerprint(file: Pick<File, 'name' | 'size' | 'lastModified'>): string {
  return `${file.name.toLowerCase()}|${file.size}|${file.lastModified}`;
}

/**
 * Ramène la catégorie proposée par l'IA (anciennes familles) vers les
 * vraies familles de la boutique, d'après le nom du produit.
 * Chaque couleur reste un produit séparé : on ne regroupe rien ici.
 */
export function mapToShopCategory(aiCategory: string, name: string): string {
  const text = `${aiCategory} ${name}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (/maillot/.test(text)) return 'Maillots';
  if (/t-?shirt|polo|debardeur|chemise/.test(text)) return 'T-shirts';
  if (/ensemble|survetement|jogging.*(haut|capuche)|set\b/.test(text)) return 'Ensembles';
  if (/sweat|hoodie|pull|veste|blouson/.test(text)) return 'Sweats';
  if (/short|bermuda/.test(text)) return 'Shorts';
  if (/pantalon|cargo|jean|jogging/.test(text)) return 'Jogging et Pantalons';
  if (/casquette|bonnet|chaussette|ceinture|sac|accessoire/.test(text)) return 'Accessoires';
  if ((BULK_IMPORT_CATEGORIES as readonly string[]).includes(aiCategory)) return aiCategory;
  return 'Ensembles';
}

/** Nom simple sans le mot « femme » (règle de Lélé pour les produits). */
export function cleanBulkName(name: string): string {
  return (name || '')
    .replace(/\bfemme\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

/** Slug unique : ajoute -2, -3… si le nom existe déjà (base ou lot). */
export function uniqueSlug(name: string, taken: Set<string>): string {
  const base = generateSlug(name) || 'produit';
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

export interface BulkDraftLike {
  name: string;
  category: string;
  price: string;
  stock: string;
  cloudUrl: string | null;
  selected: boolean;
  savedId: string | null;
}

/** Raisons qui empêchent d'enregistrer un produit du lot. */
export function bulkItemProblems(item: BulkDraftLike): string[] {
  const problems: string[] = [];
  if (!item.cloudUrl) problems.push('photo pas encore envoyée');
  if (item.name.trim().length < 3) problems.push('nom à compléter');
  if (!item.category) problems.push('catégorie à choisir');
  const price = Number(item.price);
  if (!Number.isFinite(price) || price <= 0) problems.push('prix à indiquer');
  const stock = Number(item.stock);
  if (item.stock === '' || !Number.isFinite(stock) || stock < 0) problems.push('quantité à indiquer');
  return problems;
}

export function parseSizes(raw: string): string[] {
  return [...new Set(
    (raw || '')
      .split(/[,;/\s]+/)
      .map((s) => s.trim().toUpperCase().replace(/^XXL$/, '2XL').replace(/^XXXL$/, '3XL'))
      .filter(Boolean),
  )];
}
