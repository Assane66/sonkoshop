/**
 * Nettoyage des données Sonko Shop — plan approuvé par Lélé le 2026-12-23.
 *
 * Logique pure (aucun accès Firestore ici) : on compare les données réelles
 * au plan établi en lecture seule le 2026-12-23 (82 produits, 6 catégories,
 * 5 bannières) et on produit la liste des actions avant → après.
 *
 * Garde-fous :
 * - Matching par id du plan + vérification du nom et du prix attendus.
 *   Si un document a changé depuis le plan, l'action est « ignorée »
 *   et signalée — jamais d'écriture à l'aveugle.
 * - Idempotent : une action déjà appliquée ressort en « déjà propre ».
 * - Aucune régénération massive de slugs (liens partagés) : seuls les
 *   2 produits sans slug en reçoivent un.
 * - Aucun changement de prix/stock. Les 2 maillots à 25 000 FCFA sont
 *   masqués (isActive=false), pas supprimés.
 */

export type RawDoc = Record<string, unknown> & { id: string };

/** Valeur sentinelle : supprimer le champ dans Firestore (deleteField). */
export const DELETE_FIELD = '__DELETE_FIELD__' as const;

export type CleanupStatus = 'a-faire' | 'deja-propre' | 'ignore';

export interface CleanupChange {
  field: string;
  before: unknown;
  after: unknown; // DELETE_FIELD = retirer le champ
}

export interface CleanupAction {
  key: string;
  group: string;
  collection: 'products' | 'categories' | 'banners';
  docId: string;
  /** Libellé lisible (nom actuel du produit / bannière / catégorie). */
  label: string;
  kind: 'update' | 'delete';
  changes: CleanupChange[];
  status: CleanupStatus;
  /** Raison quand status = 'ignore'. */
  reason?: string;
}

export interface CleanupPlan {
  actions: CleanupAction[];
  counts: { aFaire: number; dejaPropre: number; ignores: number };
}

const G = {
  masquer: 'Masquer les 2 maillots à 25 000 FCFA (erreurs)',
  noms: 'Noms des produits (fautes et espaces)',
  categoriesProduits: 'Catégorie de chaque produit',
  categoriesDocs: 'Catégories (documents)',
  bannieres: 'Bannières',
  promos: 'Promos (pourcentages et dates expirées)',
  slugs: 'Liens des 2 sacs Nike sans slug',
} as const;

/** Catégories finales approuvées : valeur actuelle → valeur finale. */
const CATEGORY_MAP: Record<string, string> = {
  'Maillot ': 'Maillots',
  Maillot: 'Maillots',
  Maillots: 'Maillots',
  'Chaussures ': 'Chaussures',
  Chaussures: 'Chaussures',
  'Équipements sportifs ': 'Équipements sportifs',
  'Équipements sportifs': 'Équipements sportifs',
  Modes: 'Mode',
  Mode: 'Mode',
  'trophée  ': 'Trophées',
  'trophée': 'Trophées',
  Trophée: 'Trophées',
  Trophées: 'Trophées',
};

/** Les 2 maillots à 25 000 FCFA : erreurs, à masquer (décision Lélé). */
const MASK_PRODUCTS: Array<{ id: string; expectedName: string; expectedPrice: number }> = [
  { id: 'AJP9LjPCwHpqZJ20BMOl', expectedName: 'Maillot FC Barcelone Domicile 2026-2027', expectedPrice: 25000 },
  { id: 'OQ4VgMzWIxk2ygWhR6TV', expectedName: 'Maillot Arsenal Domicile 2026-2027', expectedPrice: 25000 },
];

/**
 * Renommages précis du plan (confiance Haute + décisions Lélé).
 * expectedName = nom exact au moment du plan (espaces compris).
 */
const RENAMES: Array<{ id: string; expectedName: string; expectedPrice: number; newName: string }> = [
  // RHUDE : garder les deux, distinguer par les coloris des descriptions.
  { id: 'LJDKLAiddq41OeTsO6wk', expectedName: ' T-shirt RHUDE Premium', expectedPrice: 4000, newName: 'T-shirt RHUDE Premium Cigars — Blanc/Kaki' },
  { id: 'MbmmQmsLyfbfiokQs1Tt', expectedName: ' T-shirt RHUDE Premium Cigars', expectedPrice: 4000, newName: 'T-shirt RHUDE Premium Cigars — Blanc/Noir' },
  // Fautes du plan §3.1
  { id: '5OFW1BMjKPf3NecN6Hju', expectedName: 'Crampon  Adidas Predator (Noir/Bleu/Blanc', expectedPrice: 25000, newName: 'Crampon Adidas Predator (Noir/Bleu/Blanc)' },
  { id: '0K1g2GkNbBvo1rvEBvjE', expectedName: 'crampon Nike Air Zoom Mercurial (Jaune Clair / Noir)', expectedPrice: 25000, newName: 'Crampon Nike Air Zoom Mercurial (Jaune Clair / Noir)' },
  { id: 'cn3t1W2ArLwG9PL5XRRx', expectedName: 'Bande de compression elastique auto-adhesive en pet pour la peau', expectedPrice: 1000, newName: 'Bande de compression élastique auto-adhésive pour la peau' },
  { id: 'KfqroWLoR6rtUSLZhaMC', expectedName: 'Crystal Palace Extérieur 2025/2026', expectedPrice: 7000, newName: 'Maillot Extérieur Crystal Palace 2025/26' },
  { id: 'q20Elq20NK2F2jgcRpNv', expectedName: 'Maillot Réal Madrid Domicile 2026', expectedPrice: 7000, newName: 'Maillot Real Madrid Domicile 2025/26' },
  { id: '9ceJzgS2hcWnSGrt3MpS', expectedName: 'Maillot Sénégal Vert Can', expectedPrice: 8000, newName: 'Maillot Sénégal Vert CAN 2025' },
  { id: 'ZGVFwV0MGUa85sZIvgDl', expectedName: 'UCL Maillot homme extérieur 25/26 FC Barcelona ', expectedPrice: 7000, newName: 'Maillot Extérieur FC Barcelone 2025/26 (UCL)' },
  { id: 'QPlv9euoxRAoX1VERXPs', expectedName: 'Maillot FC Barca Domicile 2025 - 2026', expectedPrice: 7000, newName: 'Maillot FC Barcelone Domicile 2025/26' },
  { id: 'jySAlJwXHF0dEsdT75o3', expectedName: 'Maillot Third Barca 2025/26', expectedPrice: 7000, newName: 'Maillot Third FC Barcelone 2025/26' },
  { id: 'eV7vxrm2aQv5WZBLruW3', expectedName: 'Maillot domicile PSG 2025/26', expectedPrice: 7000, newName: 'Maillot Domicile Paris Saint-Germain 2025/26' },
  { id: 'auOuy51XkFqWepdE7JRw', expectedName: 'Maillot Pays Bas Domicile Coupe du Monde 2026', expectedPrice: 9000, newName: 'Maillot Pays-Bas Domicile Coupe du Monde 2026' },
  { id: 'sO7oE3OlrbuSquJCerYt', expectedName: 'Maillot Pays Bas extérieur Coupe du Monde 2026', expectedPrice: 9000, newName: 'Maillot Pays-Bas Extérieur Coupe du Monde 2026' },
  { id: 'DVUBQJOAxEx3Adb0NIYE', expectedName: 'Blouson Sénégal Blanc original ', expectedPrice: 25000, newName: 'Blouson Sénégal Blanc Original' },
  { id: 'kgloKlS6tvO8tGZEwEaB', expectedName: 'Sac Nike beige', expectedPrice: 3500, newName: 'Sac Nike Beige' },
  { id: '7EXYeSZvIStN1BIlqroT', expectedName: 'Sac à Chaussures Nike ', expectedPrice: 3500, newName: 'Sac à Chaussures Nike' },
  { id: 'lr0Opt3jtC2ABEBYItBy', expectedName: ' Médaille d\'arts martiaux dorée', expectedPrice: 1500, newName: 'Médaille d\'Arts Martiaux Dorée' },
  // Clarifications §1.4 / §1.2 / §7 (confiance Haute)
  { id: 'Z2F6j23H0HerJHIgEcDM', expectedName: 'Maillot Olympique de Marseille 2025/2026 ', expectedPrice: 7000, newName: 'Maillot Domicile Olympique de Marseille 2025/26' },
  { id: 'PMEMRlED9Px9cUzu0qVw', expectedName: ' Adidas Predator Mania', expectedPrice: 20000, newName: 'Crampon Adidas Predator Mania' },
  { id: 'johvlKRcvaTlMrLoMjA6', expectedName: 'Maillot Domicile Authentique Arsenal 2025/26', expectedPrice: 7000, newName: 'Maillot Arsenal Domicile Authentique 2025/26' },
];

/** Slugs à créer pour les 2 produits sans slug (plan §3.3). */
const SLUG_FIXES: Array<{ id: string; expectedPrice: number; slug: string }> = [
  { id: 'kgloKlS6tvO8tGZEwEaB', expectedPrice: 3500, slug: 'sac-nike-beige' },
  { id: 'NSDwZBYdhnn6rHXXG4rh', expectedPrice: 3500, slug: 'sac-nike-orange' },
];

/** Pourcentages de promo faux (plan §6) : valeur recalculée depuis les prix. */
const PCT_FIXES: Array<{ id: string; expectedPrice: number; expectedPromo: number; pct: number }> = [
  { id: 'INFgjJXL1JWpOQlFCSOX', expectedPrice: 7000, expectedPromo: 5000, pct: 29 },
  { id: 'MOCp2QTY9GjntVADm0Yr', expectedPrice: 7000, expectedPromo: 5000, pct: 29 },
  { id: 'Z2F6j23H0HerJHIgEcDM', expectedPrice: 7000, expectedPromo: 6000, pct: 14 },
];

/** Dates de fin de promo expirées en 2025 à vider (promos permanentes). */
const PROMO_DATE_CLEAR_IDS = [
  'INFgjJXL1JWpOQlFCSOX',
  'MOCp2QTY9GjntVADm0Yr',
  'Z2F6j23H0HerJHIgEcDM',
  'cn3t1W2ArLwG9PL5XRRx',
];

/** Documents catégories : id → nom actuel attendu → nom final approuvé. */
const CATEGORY_DOCS: Array<{ id: string; expectedName: string; newName: string }> = [
  { id: 'MYJuclP6L0KUuI1QEg32', expectedName: 'Maillot ', newName: 'Maillots' },
  { id: '9tlWYGlfli74TqtRsSSB', expectedName: 'Chaussures ', newName: 'Chaussures' },
  { id: 'OEJtGVHWYB5tEXQPhbmi', expectedName: 'Équipements sportifs ', newName: 'Équipements sportifs' },
  { id: 'Gd1LD3oZngeZHm3w9420', expectedName: 'Modes', newName: 'Mode' },
  { id: 'CyYUHawMaV2kKm2jMAGs', expectedName: 'Trophée', newName: 'Trophées' },
];

const PANTALONS_CATEGORY_ID = 'cbmYmFfUuwhxr1cFZaPS';
const BARCA_ROSE_BANNER_ID = 'FNLuP8YvT9JstcfWcfui';
const BLOUSON_VERT_ID = '4ktDTlR8j4Mg3WiGz7FL';

/** Nettoyage générique sûr d'un nom : espaces, casse Domicile/Extérieur, années. */
export function cleanProductName(name: string): string {
  let n = name.replace(/^["\s]+/, '').trim().replace(/\s+/g, ' ');
  n = n.replace(/\bPays Bas\b/g, 'Pays-Bas');
  n = n.replace(/2025\s*-\s*2026/g, '2025/26').replace(/2025\/2026/g, '2025/26');
  n = n.replace(/\bdomicile\b/g, 'Domicile').replace(/\bextérieur\b/g, 'Extérieur');
  if (n.length > 0) n = n.charAt(0).toUpperCase() + n.slice(1);
  return n;
}

function str(doc: RawDoc, field: string): string {
  const v = doc[field];
  return typeof v === 'string' ? v : '';
}

function num(doc: RawDoc, field: string): number | null {
  const v = doc[field];
  return typeof v === 'number' ? v : null;
}

export function buildCleanupPlan(
  products: RawDoc[],
  categories: RawDoc[],
  banners: RawDoc[],
): CleanupPlan {
  const actions: CleanupAction[] = [];
  const byId = new Map(products.map((p) => [p.id, p]));
  const push = (a: CleanupAction) => actions.push(a);

  // --- 1. Masquer les 2 maillots à 25 000 FCFA (+ catégorie Maillots) ---
  const maskedIds = new Set<string>();
  for (const m of MASK_PRODUCTS) {
    const p = byId.get(m.id);
    if (!p) {
      push({ key: `mask-${m.id}`, group: G.masquer, collection: 'products', docId: m.id, label: m.expectedName, kind: 'update', changes: [], status: 'ignore', reason: 'Produit introuvable (déjà supprimé ?)' });
      continue;
    }
    maskedIds.add(m.id);
    const label = str(p, 'name').trim() || m.expectedName;
    if (str(p, 'name') !== m.expectedName || num(p, 'price') !== m.expectedPrice) {
      push({ key: `mask-${m.id}`, group: G.masquer, collection: 'products', docId: m.id, label, kind: 'update', changes: [], status: 'ignore', reason: `Nom ou prix différent du plan (plan : « ${m.expectedName} », ${m.expectedPrice} FCFA) — à vérifier à la main` });
      continue;
    }
    const changes: CleanupChange[] = [];
    if (p.isActive !== false) changes.push({ field: 'isActive', before: p.isActive ?? '(absent = actif)', after: false });
    if (str(p, 'category') !== 'Maillots') changes.push({ field: 'category', before: p.category, after: 'Maillots' });
    push({ key: `mask-${m.id}`, group: G.masquer, collection: 'products', docId: m.id, label, kind: 'update', changes, status: changes.length ? 'a-faire' : 'deja-propre' });
  }

  // --- 2. Noms des produits ---
  const renameById = new Map(RENAMES.map((r) => [r.id, r]));
  for (const p of products) {
    if (maskedIds.has(p.id)) continue; // masqués : on ne renomme pas
    const current = str(p, 'name');
    const label = current.trim() || p.id;
    const specific = renameById.get(p.id);
    if (specific) {
      if (current === specific.newName) {
        push({ key: `name-${p.id}`, group: G.noms, collection: 'products', docId: p.id, label, kind: 'update', changes: [], status: 'deja-propre' });
      } else if (current !== specific.expectedName || num(p, 'price') !== specific.expectedPrice) {
        push({ key: `name-${p.id}`, group: G.noms, collection: 'products', docId: p.id, label, kind: 'update', changes: [], status: 'ignore', reason: `Nom ou prix différent du plan (plan : « ${specific.expectedName.trim()} », ${specific.expectedPrice} FCFA)` });
      } else {
        push({ key: `name-${p.id}`, group: G.noms, collection: 'products', docId: p.id, label, kind: 'update', changes: [{ field: 'name', before: current, after: specific.newName }], status: 'a-faire' });
      }
      continue;
    }
    const cleaned = cleanProductName(current);
    if (cleaned !== current) {
      push({ key: `name-${p.id}`, group: G.noms, collection: 'products', docId: p.id, label, kind: 'update', changes: [{ field: 'name', before: current, after: cleaned }], status: 'a-faire' });
    }
  }
  // Renommages dont le produit a disparu
  for (const r of RENAMES) {
    if (!byId.has(r.id)) {
      push({ key: `name-${r.id}`, group: G.noms, collection: 'products', docId: r.id, label: r.expectedName.trim(), kind: 'update', changes: [], status: 'ignore', reason: 'Produit introuvable (déjà supprimé ?)' });
    }
  }

  // --- 3. Catégorie de chaque produit (+ cas Blouson Sénégal Vert) ---
  for (const p of products) {
    if (maskedIds.has(p.id)) continue; // déjà traité dans le groupe masquer
    const label = str(p, 'name').trim() || p.id;
    const current = str(p, 'category');
    if (p.id === BLOUSON_VERT_ID) {
      if (num(p, 'price') !== 25000) {
        push({ key: `cat-${p.id}`, group: G.categoriesProduits, collection: 'products', docId: p.id, label, kind: 'update', changes: [], status: 'ignore', reason: 'Prix différent du plan (25 000 FCFA)' });
        continue;
      }
      const changes: CleanupChange[] = [];
      if (current !== 'Mode') changes.push({ field: 'category', before: p.category, after: 'Mode' });
      if (p.isBonPlan === true && !num(p, 'promotionPrice')) {
        changes.push({ field: 'isBonPlan', before: true, after: false });
      }
      push({ key: `cat-${p.id}`, group: G.categoriesProduits, collection: 'products', docId: p.id, label, kind: 'update', changes, status: changes.length ? 'a-faire' : 'deja-propre' });
      continue;
    }
    const target = CATEGORY_MAP[current];
    if (target === undefined) {
      push({ key: `cat-${p.id}`, group: G.categoriesProduits, collection: 'products', docId: p.id, label, kind: 'update', changes: [], status: 'ignore', reason: `Catégorie inconnue « ${current} » — à vérifier à la main` });
    } else if (target !== current) {
      push({ key: `cat-${p.id}`, group: G.categoriesProduits, collection: 'products', docId: p.id, label, kind: 'update', changes: [{ field: 'category', before: current, after: target }], status: 'a-faire' });
    }
  }

  // --- 4. Documents catégories + suppression Pantalons vide ---
  const catById = new Map(categories.map((c) => [c.id, c]));
  for (const c of CATEGORY_DOCS) {
    const doc = catById.get(c.id);
    if (!doc) {
      push({ key: `catdoc-${c.id}`, group: G.categoriesDocs, collection: 'categories', docId: c.id, label: c.newName, kind: 'update', changes: [], status: 'ignore', reason: 'Catégorie introuvable' });
      continue;
    }
    const current = str(doc, 'name');
    if (current === c.newName) {
      push({ key: `catdoc-${c.id}`, group: G.categoriesDocs, collection: 'categories', docId: c.id, label: c.newName, kind: 'update', changes: [], status: 'deja-propre' });
    } else if (current !== c.expectedName) {
      push({ key: `catdoc-${c.id}`, group: G.categoriesDocs, collection: 'categories', docId: c.id, label: current, kind: 'update', changes: [], status: 'ignore', reason: `Nom différent du plan (plan : « ${c.expectedName} »)` });
    } else {
      push({ key: `catdoc-${c.id}`, group: G.categoriesDocs, collection: 'categories', docId: c.id, label: current.trim(), kind: 'update', changes: [{ field: 'name', before: current, after: c.newName }], status: 'a-faire' });
    }
  }
  const pantalons = catById.get(PANTALONS_CATEGORY_ID);
  if (!pantalons) {
    push({ key: 'catdoc-pantalons', group: G.categoriesDocs, collection: 'categories', docId: PANTALONS_CATEGORY_ID, label: 'Pantalons', kind: 'delete', changes: [], status: 'deja-propre' });
  } else {
    const usedBy = products.filter((p) => str(p, 'category').trim().toLowerCase().startsWith('pantalon'));
    if (usedBy.length > 0) {
      push({ key: 'catdoc-pantalons', group: G.categoriesDocs, collection: 'categories', docId: PANTALONS_CATEGORY_ID, label: str(pantalons, 'name').trim(), kind: 'delete', changes: [], status: 'ignore', reason: `${usedBy.length} produit(s) utilisent encore cette catégorie` });
    } else if (str(pantalons, 'name') !== 'Pantalons ' && str(pantalons, 'name') !== 'Pantalons') {
      push({ key: 'catdoc-pantalons', group: G.categoriesDocs, collection: 'categories', docId: PANTALONS_CATEGORY_ID, label: str(pantalons, 'name').trim(), kind: 'delete', changes: [], status: 'ignore', reason: 'Nom différent du plan' });
    } else {
      push({ key: 'catdoc-pantalons', group: G.categoriesDocs, collection: 'categories', docId: PANTALONS_CATEGORY_ID, label: 'Pantalons (vide)', kind: 'delete', changes: [], status: 'a-faire' });
    }
  }

  // --- 5. Bannières ---
  const bannerById = new Map(banners.map((b) => [b.id, b]));
  const bannerFix = (
    id: string,
    expected: Record<string, string>,
    changes: Array<{ field: string; after: string }>,
  ) => {
    const b = bannerById.get(id);
    if (!b) {
      push({ key: `ban-${id}`, group: G.bannieres, collection: 'banners', docId: id, label: expected.title ?? id, kind: 'update', changes: [], status: 'ignore', reason: 'Bannière introuvable' });
      return;
    }
    const label = str(b, 'title') || id;
    const realChanges: CleanupChange[] = [];
    let mismatch: string | null = null;
    for (const ch of changes) {
      const cur = str(b, ch.field);
      if (cur === ch.after) continue;
      if (expected[ch.field] !== undefined && cur !== expected[ch.field]) {
        mismatch = `${ch.field} différent du plan (plan : « ${expected[ch.field]} », actuel : « ${cur} »)`;
        break;
      }
      realChanges.push({ field: ch.field, before: cur, after: ch.after });
    }
    if (mismatch) {
      push({ key: `ban-${id}`, group: G.bannieres, collection: 'banners', docId: id, label, kind: 'update', changes: [], status: 'ignore', reason: mismatch });
    } else {
      push({ key: `ban-${id}`, group: G.bannieres, collection: 'banners', docId: id, label, kind: 'update', changes: realChanges, status: realChanges.length ? 'a-faire' : 'deja-propre' });
    }
  };
  bannerFix('45R0T7gMKtHDlFakaYVn', { title: 'Real Madrid 2025-2026', subtitle: 'ADDIDAS' }, [{ field: 'subtitle', after: 'ADIDAS' }]);
  bannerFix('SxqxxDMWhpHRWkbVpIuY', { title: 'DECOUVRIRE', link: '/products?category=Maillot%20' }, [
    { field: 'title', after: 'Découvrir' },
    { field: 'link', after: '/products?category=Maillots' },
  ]);
  bannerFix('aiNKdZcx7IqqI9x23Xtv', { title: 'Decouvrir' }, [{ field: 'title', after: 'Découvrir' }]);
  bannerFix('ywfHYAsBwTSDV6Pdre7M', { title: 'CDM 2026', link: 'products/maillot-sngal-domicile-coupe-du-monde-2026' }, [
    { field: 'link', after: '/products/maillot-sngal-domicile-coupe-du-monde-2026' },
  ]);
  const barcaRose = bannerById.get(BARCA_ROSE_BANNER_ID);
  if (!barcaRose) {
    push({ key: 'ban-barca-rose', group: G.bannieres, collection: 'banners', docId: BARCA_ROSE_BANNER_ID, label: 'Barça Rose', kind: 'delete', changes: [], status: 'deja-propre' });
  } else if (str(barcaRose, 'title') !== 'Barça Rose') {
    push({ key: 'ban-barca-rose', group: G.bannieres, collection: 'banners', docId: BARCA_ROSE_BANNER_ID, label: str(barcaRose, 'title'), kind: 'delete', changes: [], status: 'ignore', reason: 'Titre différent du plan (« Barça Rose »)' });
  } else {
    push({ key: 'ban-barca-rose', group: G.bannieres, collection: 'banners', docId: BARCA_ROSE_BANNER_ID, label: 'Barça Rose (produit inexistant)', kind: 'delete', changes: [], status: 'a-faire' });
  }

  // --- 6. Promos : pourcentages faux + dates expirées ---
  for (const f of PCT_FIXES) {
    const p = byId.get(f.id);
    if (!p) continue;
    const label = str(p, 'name').trim() || f.id;
    if (num(p, 'price') !== f.expectedPrice || num(p, 'promotionPrice') !== f.expectedPromo) {
      push({ key: `pct-${f.id}`, group: G.promos, collection: 'products', docId: f.id, label, kind: 'update', changes: [], status: 'ignore', reason: 'Prix différents du plan' });
    } else if (num(p, 'promotionPercentage') === f.pct) {
      push({ key: `pct-${f.id}`, group: G.promos, collection: 'products', docId: f.id, label, kind: 'update', changes: [], status: 'deja-propre' });
    } else {
      push({ key: `pct-${f.id}`, group: G.promos, collection: 'products', docId: f.id, label, kind: 'update', changes: [{ field: 'promotionPercentage', before: p.promotionPercentage ?? '(absent)', after: f.pct }], status: 'a-faire' });
    }
  }
  // Bande élastique : pourcentage sans prix promo → retirer le champ.
  const bande = byId.get('cn3t1W2ArLwG9PL5XRRx');
  if (bande && bande.promotionPercentage != null && !num(bande, 'promotionPrice')) {
    push({ key: 'pct-bande', group: G.promos, collection: 'products', docId: bande.id, label: str(bande, 'name').trim(), kind: 'update', changes: [{ field: 'promotionPercentage', before: bande.promotionPercentage, after: DELETE_FIELD }], status: 'a-faire' });
  }
  for (const id of PROMO_DATE_CLEAR_IDS) {
    const p = byId.get(id);
    if (!p) continue;
    const label = str(p, 'name').trim() || id;
    if (p.promotionEndDate == null) {
      push({ key: `enddate-${id}`, group: G.promos, collection: 'products', docId: id, label, kind: 'update', changes: [], status: 'deja-propre' });
    } else {
      push({ key: `enddate-${id}`, group: G.promos, collection: 'products', docId: id, label, kind: 'update', changes: [{ field: 'promotionEndDate', before: p.promotionEndDate, after: DELETE_FIELD }], status: 'a-faire' });
    }
  }

  // --- 7. Slugs des 2 sacs Nike ---
  for (const s of SLUG_FIXES) {
    const p = byId.get(s.id);
    if (!p) {
      push({ key: `slug-${s.id}`, group: G.slugs, collection: 'products', docId: s.id, label: s.slug, kind: 'update', changes: [], status: 'ignore', reason: 'Produit introuvable' });
      continue;
    }
    const label = str(p, 'name').trim() || s.id;
    const cur = str(p, 'slug');
    if (cur === s.slug) {
      push({ key: `slug-${s.id}`, group: G.slugs, collection: 'products', docId: s.id, label, kind: 'update', changes: [], status: 'deja-propre' });
    } else if (cur !== '' || num(p, 'price') !== s.expectedPrice) {
      push({ key: `slug-${s.id}`, group: G.slugs, collection: 'products', docId: s.id, label, kind: 'update', changes: [], status: 'ignore', reason: cur !== '' ? `Slug déjà présent (« ${cur} »)` : 'Prix différent du plan' });
    } else {
      push({ key: `slug-${s.id}`, group: G.slugs, collection: 'products', docId: s.id, label, kind: 'update', changes: [{ field: 'slug', before: '(absent)', after: s.slug }], status: 'a-faire' });
    }
  }

  const counts = {
    aFaire: actions.filter((a) => a.status === 'a-faire').length,
    dejaPropre: actions.filter((a) => a.status === 'deja-propre').length,
    ignores: actions.filter((a) => a.status === 'ignore').length,
  };
  return { actions, counts };
}

/** Affichage lisible d'une valeur avant/après. */
export function formatCleanupValue(v: unknown): string {
  if (v === DELETE_FIELD) return '(champ retiré)';
  if (v === true) return 'oui';
  if (v === false) return 'non';
  if (v == null) return '(vide)';
  return String(v);
}
