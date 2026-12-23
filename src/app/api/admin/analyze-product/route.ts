import { NextResponse } from 'next/server';
import { firebaseConfig } from '@/lib/firebase-config';
import {
  AI_ANALYSIS_PROMPT,
  AI_RESPONSE_SCHEMA,
  validateAiSuggestion,
} from '@/lib/ai-product-analysis';

/**
 * POST /api/admin/analyze-product
 * Analyse la photo d'un produit avec Gemini vision et propose
 * nom + catégorie + description. Lélé garde la main sur prix,
 * stock et tailles, et valide toujours avant publication.
 *
 * Sécurité :
 * - Admin uniquement : le jeton Firebase de l'appelant est vérifié
 *   côté serveur (identitytoolkit), puis le rôle « admin » est lu
 *   dans Firestore avec ce même jeton. Aucune confiance au client.
 * - La clé Gemini vit uniquement dans GEMINI_API_KEY (variable
 *   d'environnement serveur, Vercel) : jamais dans le code, jamais
 *   envoyée au navigateur.
 * - Seules les images du Cloudinary de la boutique sont acceptées
 *   (pas d'URL arbitraire : pas de SSRF), taille bornée.
 * - Sans GEMINI_API_KEY : 503 propre, l'assistant retombe sur la
 *   dictée + description locale, rien ne casse.
 */

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLOUDINARY_HOST = 'res.cloudinary.com';
const CLOUDINARY_CLOUD = 'dm6yuokre';
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-3.8-flash';

function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

/** Vérifie le jeton Firebase et le rôle admin. Retourne l'uid ou une erreur HTTP. */
async function requireAdmin(
  request: Request,
): Promise<{ uid: string } | { error: NextResponse }> {
  const authHeader = request.headers.get('authorization') || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return { error: jsonError(401, 'unauthenticated', 'Connexion admin requise.') };
  }

  // 1. Le jeton est-il valide et à qui appartient-il ?
  let uid = '';
  try {
    const lookup = await fetchWithTimeout(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
      10_000,
    );
    if (!lookup.ok) {
      return { error: jsonError(401, 'invalid_token', 'Session expirée, reconnecte-toi en admin.') };
    }
    const data = (await lookup.json()) as { users?: Array<{ localId?: string }> };
    uid = data.users?.[0]?.localId || '';
  } catch (error) {
    console.error('analyze-product: identitytoolkit injoignable', error instanceof Error ? error.message : error);
    return { error: jsonError(502, 'auth_unavailable', 'Vérification de session impossible, réessaie.') };
  }
  if (!uid) {
    return { error: jsonError(401, 'invalid_token', 'Session expirée, reconnecte-toi en admin.') };
  }

  // 2. Le rôle admin est lu dans Firestore AVEC le jeton de l'appelant :
  //    les règles n'autorisent la lecture que de son propre document.
  try {
    const docUrl =
      `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}` +
      `/databases/(default)/documents/users/${encodeURIComponent(uid)}`;
    const docRes = await fetchWithTimeout(
      docUrl,
      { headers: { Authorization: `Bearer ${idToken}` } },
      10_000,
    );
    if (!docRes.ok) {
      return { error: jsonError(403, 'not_admin', "Ce compte n'a pas le rôle admin.") };
    }
    const doc = (await docRes.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    if (doc.fields?.role?.stringValue !== 'admin') {
      return { error: jsonError(403, 'not_admin', "Ce compte n'a pas le rôle admin.") };
    }
  } catch (error) {
    console.error('analyze-product: Firestore REST injoignable', error instanceof Error ? error.message : error);
    return { error: jsonError(502, 'auth_unavailable', 'Vérification du rôle impossible, réessaie.') };
  }

  return { uid };
}

/** Valide l'URL d'image : uniquement le Cloudinary de la boutique. */
function parseImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 2048) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.hostname !== CLOUDINARY_HOST) return null;
  if (!url.pathname.startsWith(`/${CLOUDINARY_CLOUD}/image/upload/`)) return null;
  return url.toString();
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if ('error' in auth) return auth.error;

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonError(
      503,
      'ai_not_configured',
      "Analyse IA non configurée : ajoute GEMINI_API_KEY dans Vercel (voir docs/ASSISTANT-IA.md). La dictée reste disponible.",
    );
  }

  let body: { imageUrl?: unknown; hint?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonError(400, 'bad_request', 'Requête illisible.');
  }

  const imageUrl = parseImageUrl(body.imageUrl);
  if (!imageUrl) {
    return jsonError(400, 'bad_image_url', 'Photo invalide : envoie d\'abord la photo du produit.');
  }
  const hint = typeof body.hint === 'string' ? body.hint.trim().slice(0, 500) : '';

  // Télécharge la photo côté serveur (bornée en taille et en type).
  let imageBase64 = '';
  let imageMime = '';
  try {
    const imgRes = await fetchWithTimeout(imageUrl, {}, 15_000);
    if (!imgRes.ok) {
      return jsonError(502, 'image_fetch_failed', 'Photo introuvable, réessaie après l\'envoi.');
    }
    imageMime = (imgRes.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!IMAGE_TYPES.has(imageMime)) {
      return jsonError(400, 'bad_image_type', 'Format de photo non pris en charge (JPEG, PNG ou WebP).');
    }
    const declared = Number(imgRes.headers.get('content-length') || 0);
    if (declared > MAX_IMAGE_BYTES) {
      return jsonError(413, 'image_too_large', 'Photo trop lourde pour l\'analyse (8 Mo maximum).');
    }
    const buffer = Buffer.from(await imgRes.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return jsonError(413, 'image_too_large', 'Photo trop lourde pour l\'analyse (8 Mo maximum).');
    }
    imageBase64 = buffer.toString('base64');
  } catch {
    return jsonError(502, 'image_fetch_failed', 'Photo introuvable, réessaie après l\'envoi.');
  }

  const model = (process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL).replace(/[^a-zA-Z0-9._-]/g, '');
  const prompt = hint
    ? `${AI_ANALYSIS_PROMPT}\n\nIndication du vendeur (à prendre en compte, sans inventer au-delà) : « ${hint} »`
    : AI_ANALYSIS_PROMPT;

  const models = [...new Set([model, FALLBACK_MODEL])];
  let geminiRes: Response | null = null;
  let lastStatus = 0;
  for (const candidate of models) {
    try {
      const res = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${candidate}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType: imageMime, data: imageBase64 } },
                ],
              },
            ],
            generationConfig: {
              maxOutputTokens: 1024,
              responseMimeType: 'application/json',
              responseSchema: AI_RESPONSE_SCHEMA,
            },
          }),
        },
        45_000,
      );
      if (res.ok) { geminiRes = res; break; }
      lastStatus = res.status;
      const detail = (await res.text().catch(() => '')).slice(0, 500);
      console.error('Gemini analyze-product HTTP', candidate, res.status, detail.replace(apiKey, '[cle]'));
      if (res.status === 401 || res.status === 403) break;
    } catch {
      lastStatus = 504;
    }
  }
  if (!geminiRes) {
    return jsonError(
      502,
      `ai_unavailable_${lastStatus || 'reseau'}`,
      `L'analyse IA est indisponible pour le moment (code ${lastStatus || 'réseau'}). Dicte le produit ou écris le nom, ça marche aussi.`,
    );
  }

  let suggestion = null;
  try {
    const data = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    suggestion = validateAiSuggestion(JSON.parse(text));
  } catch {
    suggestion = null;
  }
  if (!suggestion) {
    return jsonError(
      502,
      'ai_bad_response',
      "L'IA n'a pas pu décrire cette photo. Essaie une photo plus nette, ou dicte le produit.",
    );
  }

  return NextResponse.json({ suggestion });
}
