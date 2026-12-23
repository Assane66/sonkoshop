import type { Product } from '@/types';
import { firebaseConfig } from '@/lib/firebase';
import { generateSlug, isProductVisible, normalizeSlug } from '@/lib/product-utils';

/**
 * Lecture Firestore côté SERVEUR via l'API REST.
 *
 * Pourquoi pas le SDK client (firebase/firestore) comme avant ? Sur Vercel,
 * getDocs() côté serveur ne répond pas de façon fiable (connexion temps réel
 * pensée pour le navigateur) : toutes les fiches produit tombaient dans le
 * catch et affichaient « Produit non trouvé », alors que l'accueil et la
 * liste, lus côté client, fonctionnaient. L'API REST est un simple fetch
 * HTTPS, fiable en serverless, et garde metadata/SEO côté serveur.
 * Lecture seule, règles Firestore publiques sur products/categories.
 */

type FirestoreValue = Record<string, unknown>;

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
}

const BASE_URL = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

/** Convertit une valeur REST Firestore en valeur JS ordinaire. */
export function parseFirestoreValue(value: FirestoreValue | undefined): unknown {
  if (!value || typeof value !== 'object') return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return value.booleanValue;
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return value.timestampValue;
  if ('arrayValue' in value) {
    const values = (value.arrayValue as { values?: FirestoreValue[] })?.values || [];
    return values.map((v) => parseFirestoreValue(v));
  }
  if ('mapValue' in value) {
    const fields = (value.mapValue as { fields?: Record<string, FirestoreValue> })?.fields || {};
    return Object.fromEntries(
      Object.entries(fields).map(([k, v]) => [k, parseFirestoreValue(v)]),
    );
  }
  return undefined;
}

/** Convertit un document REST en Product (id extrait du chemin). */
export function documentToProduct(doc: FirestoreDocument): Product {
  const id = doc.name.split('/').pop() || '';
  const data: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc.fields || {})) {
    data[key] = parseFirestoreValue(value);
  }
  const imageUrls = Array.isArray(data.imageUrls) && data.imageUrls.length > 0
    ? (data.imageUrls as string[])
    : typeof data.imageUrl === 'string' && data.imageUrl
      ? [data.imageUrl]
      : [];
  return { ...data, id, imageUrls } as Product;
}

async function restFetch(path: string, init?: RequestInit): Promise<unknown> {
  const separator = path.includes('?') ? '&' : '?';
  const response = await fetch(`${BASE_URL}${path}${separator}key=${firebaseConfig.apiKey}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Firestore REST ${response.status} sur ${path.split('?')[0]} : ${body.slice(0, 300)}`);
  }
  return response.json();
}

/** Requête structurée : documents de `collectionId` où `field == value`. */
export async function queryDocumentsByField(
  collectionId: string,
  field: string,
  value: string,
  limitCount = 12,
): Promise<Product[]> {
  const result = await restFetch(':runQuery', {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath: field },
            op: 'EQUAL',
            value: { stringValue: value },
          },
        },
        limit: limitCount,
      },
    }),
  });
  if (!Array.isArray(result)) return [];
  return result
    .filter((entry): entry is { document: FirestoreDocument } => Boolean(entry?.document))
    .map((entry) => documentToProduct(entry.document));
}

/** Liste bornée d'une collection (catalogue actuel ~82 produits). */
export async function listDocuments(collectionId: string, pageSize = 300): Promise<Product[]> {
  const result = (await restFetch(`/${collectionId}?pageSize=${pageSize}`)) as {
    documents?: FirestoreDocument[];
  };
  return (result.documents || []).map(documentToProduct);
}

/** Document par identifiant, null si absent (404) ou illisible. */
export async function getDocumentById(collectionId: string, id: string): Promise<Product | null> {
  try {
    const doc = (await restFetch(`/${collectionId}/${encodeURIComponent(id)}`)) as FirestoreDocument;
    return doc?.name ? documentToProduct(doc) : null;
  } catch (error) {
    if (error instanceof Error && error.message.includes('Firestore REST 404')) return null;
    throw error;
  }
}

/**
 * Retrouve un produit visible par le slug d'URL, en tolérant l'historique
 * des données : slug stocké avec tiret initial (« -ballon-de-basketball »,
 * nom commençant par un espace), accents supprimés (« sngal »), slug absent
 * (repli sur le slug généré depuis le nom), ou id Firestore dans l'URL.
 */
export function matchProductBySlug(products: Product[], slug: string): Product | null {
  const wanted = normalizeSlug(slug);
  if (!wanted) return null;
  const visible = products.filter(isProductVisible);
  return (
    visible.find((p) => p.slug && normalizeSlug(p.slug) === wanted) ||
    visible.find((p) => p.id === slug) ||
    visible.find((p) => generateSlug(p.name || '') === wanted) ||
    null
  );
}

export async function getProductBySlugServer(slug: string): Promise<Product | null> {
  const wanted = normalizeSlug(slug);
  // 1) Requêtes ciblées sur le champ slug : forme d'URL, forme normalisée,
  //    ancien slug avec tiret initial.
  const candidates = [...new Set([slug, wanted, `-${wanted}`].filter(Boolean))];
  for (const candidate of candidates) {
    const found = await queryDocumentsByField('products', 'slug', candidate, 1);
    if (found.length > 0) {
      return isProductVisible(found[0]) ? found[0] : null;
    }
  }

  // 2) Repli : l'URL contient l'identifiant Firestore du produit.
  const byId = await getDocumentById('products', slug);
  if (byId) return isProductVisible(byId) ? byId : null;

  // 3) Dernier repli : produit sans slug ou slug incohérent, retrouvé par
  //    comparaison normalisée sur la liste bornée du catalogue.
  const all = await listDocuments('products', 300);
  return matchProductBySlug(all, slug);
}

export async function getSuggestedProductsServer(product: Product | null): Promise<Product[]> {
  if (!product?.category) return [];
  const sameCategory = await queryDocumentsByField('products', 'category', product.category, 12);
  return sameCategory
    .filter((p) => p.id !== product.id && isProductVisible(p))
    .slice(0, 4);
}
