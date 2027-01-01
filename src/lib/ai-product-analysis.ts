import { ASSISTANT_CATEGORIES } from './product-assistant';

/**
 * Analyse photo par IA (Gemini vision, côté serveur uniquement).
 * Ce module ne contient que les types, le prompt et la validation stricte
 * de la réponse du modèle : aucune clé, aucun appel réseau ici.
 * La route serveur est src/app/api/admin/analyze-product/route.ts.
 */

export interface AiProductSuggestion {
  name: string;
  category: string;
  description: string;
  suggestedSizes: string[];
}

const MAX_NAME = 90;
const MAX_DESCRIPTION = 600;
const MAX_SIZES = 12;
const MAX_SIZE_LABEL = 12;

export const AI_ANALYSIS_PROMPT = `Tu es l'assistant de Sonko Shop, boutique de vêtements et équipements sportifs au Sénégal.
Regarde la photo du produit et propose une fiche produit en français.

Règles strictes :
- Identifie le type de produit (maillot de football, pull, t-shirt, tissu/wax, chaussures, ballon, trophée, etc.).
- Si c'est un maillot et que le club ou l'équipe nationale est reconnaissable avec certitude (logo, couleurs, nom visible), nomme-le. Sinon, décris sans inventer de club.
- Nom : court, style boutique, par exemple « Maillot FC Barcelone Domicile », « Pull col rond bleu marine », « T-shirt imprimé wax », « Tissu wax motif géométrique orange ». Maximum ${MAX_NAME} caractères.
- Catégorie : exactement une parmi ${ASSISTANT_CATEGORIES.join(' / ')}. T-shirt seul = T-shirts. Ensemble deux pièces (veste + pantalon, t-shirt + pantalon, jogging complet) = Ensembles. Maillot de sport seul = Maillots. Short seul = Shorts. Pantalon ou jogging seul = Jogging et Pantalons. Sweat, hoodie ou pull seul = Sweats.
- Description : 2 à 3 phrases vendeuses et honnêtes en français simple : couleurs, style, matière apparente seulement si elle se voit, usage. Ne promets jamais « officiel », « authentique », « original » ni une marque si ce n'est pas certain. N'invente ni prix, ni stock, ni saison si elle n'est pas visible.
- Tailles suggérées : seulement si c'est évident (ex. tailles de vêtement S à XXL, pointures pour des chaussures) ; sinon liste vide. Le vendeur décidera.
- Si la photo ne montre pas un produit vendable ou est illisible, mets un nom générique prudent et une description courte qui le signale.

Réponds uniquement avec le JSON demandé.`;

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

/**
 * Valide la réponse du modèle : on ne fait jamais confiance au JSON brut.
 * Retourne null si la suggestion est inexploitable.
 */
export function validateAiSuggestion(raw: unknown): AiProductSuggestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;

  const name = cleanText(data.name, MAX_NAME);
  const description = cleanText(data.description, MAX_DESCRIPTION);
  const categoryRaw = cleanText(data.category, 40);
  const category = (ASSISTANT_CATEGORIES as readonly string[]).includes(categoryRaw)
    ? categoryRaw
    : 'Ensembles';

  const suggestedSizes = Array.isArray(data.suggestedSizes)
    ? [...new Set(
        data.suggestedSizes
          .map((s) => cleanText(s, MAX_SIZE_LABEL).toUpperCase())
          .filter((s) => /^[A-Z0-9][A-Z0-9 /.-]*$/.test(s)),
      )].slice(0, MAX_SIZES)
    : [];

  if (name.length < 3 || description.length < 10) return null;
  return { name, category, description, suggestedSizes };
}

/** Schéma JSON imposé à Gemini (responseSchema) pour une réponse structurée. */
export const AI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    name: { type: 'STRING' },
    category: { type: 'STRING', enum: [...ASSISTANT_CATEGORIES] },
    description: { type: 'STRING' },
    suggestedSizes: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['name', 'category', 'description', 'suggestedSizes'],
} as const;
