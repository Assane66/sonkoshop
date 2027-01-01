/**
 * Catégories Sonko Shop (demande de Lélé, 2027-01-01) : de vraies
 * catégories produits, pas seulement « Mode ». Ordre d'affichage partout
 * (chips accueil, page Catégories, menu). Les catégories sans produit
 * (Maillots, Shorts, Accessoires, Équipements sportifs pour l'instant)
 * ne sont pas affichées côté public ; elles existent dans la structure
 * pour les futurs produits.
 */
export const CATEGORY_ORDER = [
  'T-shirts',
  'Ensembles',
  'Maillots',
  'Shorts',
  'Jogging et Pantalons',
  'Sweats',
  'Accessoires',
  'Équipements sportifs',
] as const;

export function sortCategories<T extends { name: string }>(items: T[]): T[] {
  const order = CATEGORY_ORDER as readonly string[];
  return [...items].sort((a, b) => {
    const ia = order.indexOf(a.name);
    const ib = order.indexOf(b.name);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}
