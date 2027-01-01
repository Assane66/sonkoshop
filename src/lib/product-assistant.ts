/**
 * Assistant produits — analyse locale en français (phase 1, sans clé API).
 *
 * L'admin dicte ou écrit une description libre, par exemple :
 *   « Maillot Sénégal blanc 2026, 8 000 francs, stock 20, tailles M, L, XL »
 * et cette fonction en extrait un brouillon de produit éditable.
 *
 * Structure prête pour Gemini : plus tard, une fonction serveur pourra
 * produire le même `ParsedProductDraft` à partir de la photo + du texte
 * (Genkit est déjà installé). En phase 1, rien n'est envoyé à un service
 * externe : tout est analysé dans le navigateur.
 */

export interface ParsedProductDraft {
  name: string;
  category: string;
  description: string;
  price: number | null;
  stock: number | null;
  sizes: string[];
  /** Ce qui n'a pas pu être deviné et doit être complété par l'admin. */
  missing: string[];
}

export const ASSISTANT_CATEGORIES = [
  'T-shirts',
  'Ensembles',
  'Maillots',
  'Shorts',
  'Jogging et Pantalons',
  'Sweats',
  'Accessoires',
  'Équipements sportifs',
] as const;

// Ordre important : « ensemble t-shirt et pantalon » doit tomber dans
// Ensembles, pas T-shirts ; « maillot » avant le reste.
const CATEGORY_KEYWORDS: Array<{ category: string; keywords: string[] }> = [
  { category: 'Maillots', keywords: ['maillot'] },
  { category: 'Ensembles', keywords: ['ensemble', 'survêtement', 'survetement', 'deux pièces', 'deux pieces'] },
  { category: 'Shorts', keywords: ['short'] },
  { category: 'Jogging et Pantalons', keywords: ['pantalon', 'jogging', 'cargo', 'jean', 'legging'] },
  { category: 'Sweats', keywords: ['sweat', 'hoodie', 'pull', 'blouson', 'veste', 'manteau', 'cardigan'] },
  { category: 'T-shirts', keywords: ['t-shirt', 'tshirt', 'tee-shirt', 'polo', 'chemise', 'débardeur', 'debardeur', 'robe', 'jupe', 'boubou', 'tissu', 'wax'] },
  { category: 'Accessoires', keywords: ['casquette', 'chapeau', 'sac', 'ceinture', 'lunettes', 'montre'] },
  { category: 'Équipements sportifs', keywords: ['ballon', 'gant', 'protège', 'protege', 'sifflet', 'équipement', 'equipement', 'chaussette', 'gourde', 'bande', 'crampon', 'chaussure', 'basket', 'sneaker'] },
];

const SMALL_NUMBERS: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
  six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
  treize: 13, quatorze: 14, quinze: 15, seize: 16, 'dix-sept': 17,
  'dix-huit': 18, 'dix-neuf': 19, vingt: 20, trente: 30, quarante: 40,
  cinquante: 50, soixante: 60, 'soixante-dix': 70, 'quatre-vingt': 80,
  'quatre-vingts': 80, 'quatre-vingt-dix': 90, cent: 100, cents: 100,
};

function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Convertit un nombre français en lettres (ex. « vingt-cinq mille » -> 25000). */
export function frenchWordsToNumber(raw: string): number | null {
  const words = stripAccents(raw.toLowerCase())
    .replace(/\bet\b/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length === 0) return null;

  let total = 0;
  let current = 0;
  let seen = false;
  for (const word of words) {
    if (word === 'mille') {
      current = (current === 0 ? 1 : current) * 1000;
      total += current;
      current = 0;
      seen = true;
    } else if (word === 'million' || word === 'millions') {
      current = (current === 0 ? 1 : current) * 1_000_000;
      total += current;
      current = 0;
      seen = true;
    } else if (word === 'cent' || word === 'cents') {
      current = (current === 0 ? 1 : current) * 100;
      seen = true;
    } else if (word in SMALL_NUMBERS) {
      // « quatre vingt » = 80 : le 4 multiplie le 20 qui suit.
      if (current === 4 && SMALL_NUMBERS[word] === 20) {
        current = 80;
      } else {
        current += SMALL_NUMBERS[word];
      }
      seen = true;
    } else {
      return null;
    }
  }
  return seen ? total + current : null;
}

function removeMatch(text: string, match: RegExpMatchArray): string {
  if (match.index === undefined) return text;
  return text.slice(0, match.index) + ' ' + text.slice(match.index + match[0].length);
}

function parseDigitAmount(raw: string): number | null {
  // Formats acceptés : 15000, 15 000, 15.000, 15,000
  const cleaned = raw.replace(/[\s.]/g, '').replace(/,(\d{3})$/, '$1');
  if (!/^\d+$/.test(cleaned)) return null;
  const value = parseInt(cleaned, 10);
  return Number.isFinite(value) ? value : null;
}

function extractPrice(text: string): { price: number | null; rest: string } {
  const lower = text.toLowerCase();

  // 1) Montant explicite avec devise : « 8 000 francs », « 15000 FCFA », « 15.000f »
  const withCurrency = lower.match(
    /(\d[\d\s.]*\d|\d)\s*(?:fcfa|francs?|f\b)/,
  );
  if (withCurrency) {
    const price = parseDigitAmount(withCurrency[1]);
    if (price) return { price, rest: removeMatch(text, withCurrency) };
  }

  // 2) « prix 15000 », « à 15000 », « pour 15 mille »
  const withKeyword = lower.match(
    /(?:prix|à|a|pour|coûte|coute|vaut)\s*:?\s*(\d[\d\s.]*\d|\d)\s*(mille)?/,
  );
  if (withKeyword) {
    let price = parseDigitAmount(withKeyword[1]);
    if (price && withKeyword[2]) price *= 1000;
    if (price) return { price, rest: removeMatch(text, withKeyword) };
  }

  // 3) Nombre en lettres + « mille » (+ devise) : « cinq mille francs »,
  //    où qu'il soit dans la phrase.
  const wordsPrice = lower.match(
    /\b((?:[a-zà-ÿ-]+\s+){0,3}?[a-zà-ÿ-]+\s+mille(?:\s+(?:cinq|deux|trois|quatre|cent|cents))*?)\s*(?:fcfa|francs?)?\b/,
  );
  if (wordsPrice) {
    const price = frenchWordsToNumber(wordsPrice[1]);
    if (price && price >= 100) return { price, rest: removeMatch(text, wordsPrice) };
  }

  // 4) « 15 mille » en chiffres
  const digitMille = lower.match(/(\d+)\s*mille\b/);
  if (digitMille) {
    return { price: parseInt(digitMille[1], 10) * 1000, rest: removeMatch(text, digitMille) };
  }

  // 5) Dernier recours : un grand nombre isolé, en évitant les années (2024-2030)
  //    et les pointures/stocks déjà retirés par l'appelant.
  const numbers = [...lower.matchAll(/\b(\d[\d\s.]*\d|\d)\b/g)]
    .map((m) => ({ raw: m[0], value: parseDigitAmount(m[1]) }))
    .filter((n) => n.value !== null && n.value >= 500 && !(n.value >= 2020 && n.value <= 2035));
  if (numbers.length > 0) {
    const best = numbers[numbers.length - 1];
    return { price: best.value, rest: text.replace(best.raw, ' ') };
  }

  return { price: null, rest: text };
}

function extractStock(text: string): { stock: number | null; rest: string } {
  const lower = text.toLowerCase();
  const rupture = lower.match(/(rupture de stock|rupture|épuisé|epuise|plus disponible|indisponible)/);
  if (rupture) {
    return { stock: 0, rest: removeMatch(text, rupture) };
  }
  const match = lower.match(
    /(?:stock|quantité|quantite|il en reste|reste|disponible?s?)\s*:?\s*(\d+)/,
  ) || lower.match(/(\d+)\s*(?:en stock|disponibles?|pièces?|pieces?|unités?|unites?)/);
  if (match) {
    return { stock: parseInt(match[1], 10), rest: removeMatch(text, match).replace(/\b(pièces?|pieces?|unités?|unites?)\b/gi, ' ') };
  }
  return { stock: null, rest: text };
}

const LETTER_SIZES = ['XXXL', 'XXL', 'XL', 'XS', 'S', 'M', 'L'];

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

/** Normalise les tailles parlées : « double XL » -> XXL, « extra large » -> XL… */
function normalizeSpokenSizes(text: string): string {
  return text
    .replace(/\b(?:double|2)\s*(?:x\s*l|xl|extra\s*large)\b/gi, 'XXL')
    .replace(/\b(?:triple|3)\s*(?:x\s*l|xl)\b/gi, 'XXXL')
    .replace(/\bextra\s*large\b/gi, 'XL')
    .replace(/\b(?:x\s*l)\b/gi, 'XL')
    .replace(/\bpetite?\s+taille\b/gi, 'S')
    .replace(/\bmoyenne?\b/gi, 'M')
    .replace(/\bgrande?\s+taille\b/gi, 'L');
}

function extractSizes(text: string): { sizes: string[]; rest: string } {
  const sizes = new Set<string>();
  let rest = normalizeSpokenSizes(text);

  // Pointures en intervalle : « pointures 40 à 44 »
  const range = rest.match(/(?:pointures?|tailles?)?\s*(3[5-9]|4[0-9]|5[0-2])\s*(?:à|a|-)\s*(3[5-9]|4[0-9]|5[0-2])/i);
  if (range) {
    const from = parseInt(range[1], 10);
    const to = parseInt(range[2], 10);
    if (to >= from && to - from <= 12) {
      for (let s = from; s <= to; s++) sizes.add(String(s));
      rest = removeMatch(rest, range);
    }
  }

  // Tailles lettres en intervalle parlé : « de M à XXL », « M jusqu'à
  // double XL » (déjà normalisé), « S à XL », « entre M et XL ».
  const letterRange = rest.match(
    /\b(?:de\s+|entre\s+)?(XS|S|M|L|XL|XXL|XXXL)\s*(?:à|a|-|jusqu['’]à|jusqu['’]a|jusque|et)\s*(XS|S|M|L|XL|XXL|XXXL)\b/i,
  );
  if (letterRange) {
    const from = SIZE_ORDER.indexOf(letterRange[1].toUpperCase());
    const to = SIZE_ORDER.indexOf(letterRange[2].toUpperCase());
    if (from >= 0 && to >= from) {
      SIZE_ORDER.slice(from, to + 1).forEach((s) => sizes.add(s));
      rest = removeMatch(rest, letterRange);
    }
  }

  // Liste explicite après « tailles » / « pointures »
  const listMatch = rest.match(/(?:tailles?|pointures?)\s*:?\s*([A-Za-z0-9,\s/-]+?)(?=[.;]|$|\s+stock|\s+prix|\s+disponible)/i);
  if (listMatch) {
    const tokens = listMatch[1].toUpperCase().split(/[\s,/]+/).filter((t) => t && t !== 'ET');
    for (const token of tokens) {
      if (LETTER_SIZES.includes(token)) sizes.add(token);
      else if (/^(3[5-9]|4[0-9]|5[0-2])$/.test(token)) sizes.add(token);
    }
    if (sizes.size > 0) rest = removeMatch(rest, listMatch);
  }

  // Tailles lettres isolées en majuscules dans le texte d'origine
  if (sizes.size === 0) {
    for (const size of LETTER_SIZES) {
      if (new RegExp(`\\b${size}\\b`).test(text)) sizes.add(size);
    }
  }

  const order = SIZE_ORDER;
  const sorted = [...sizes].sort((a, b) => {
    const ai = order.indexOf(a);
    const bi = order.indexOf(b);
    if (ai >= 0 && bi >= 0) return ai - bi;
    return (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0);
  });
  return { sizes: sorted, rest };
}

function guessCategory(text: string): string {
  const lower = stripAccents(text.toLowerCase());
  for (const { category, keywords } of CATEGORY_KEYWORDS) {
    if (keywords.some((k) => lower.includes(stripAccents(k)))) return category;
  }
  return 'Ensembles';
}

function cleanName(text: string): string {
  let name = text
    .replace(/\b(prix|stock|quantité|quantite|tailles?|pointures?|disponible|en stock|fcfa|francs?)\b/gi, ' ')
    .replace(/[,;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Ne garder que la première phrase utile si le texte est long.
  if (name.length > 80) name = name.slice(0, 80).trim();
  if (name.length > 0) name = name.charAt(0).toUpperCase() + name.slice(1);
  return name;
}


// Clubs / équipes fréquents chez Sonko Shop : formes parlées -> nom propre.
const CLUBS: Array<{ name: string; aliases: string[] }> = [
  { name: 'FC Barcelone', aliases: ['barcelone', 'barca', 'barça', 'fc barcelone'] },
  { name: 'Real Madrid', aliases: ['real madrid', 'real', 'madrid'] },
  { name: 'Arsenal', aliases: ['arsenal'] },
  { name: 'Paris Saint-Germain', aliases: ['paris saint-germain', 'paris saint germain', 'psg', 'paris'] },
  { name: 'Olympique de Marseille', aliases: ['marseille', 'om'] },
  { name: 'Manchester City', aliases: ['manchester city', 'man city'] },
  { name: 'Manchester United', aliases: ['manchester united', 'man united', 'man u'] },
  { name: 'Liverpool', aliases: ['liverpool'] },
  { name: 'Chelsea', aliases: ['chelsea'] },
  { name: 'Bayern Munich', aliases: ['bayern', 'munich'] },
  { name: 'Inter Milan', aliases: ['inter milan', 'inter'] },
  { name: 'AC Milan', aliases: ['ac milan', 'milan'] },
  { name: 'Juventus', aliases: ['juventus', 'juve'] },
  { name: 'Atlético Madrid', aliases: ['atletico', 'atlético', 'atleti'] },
  { name: 'Crystal Palace', aliases: ['crystal palace'] },
  { name: 'Al Nassr', aliases: ['al nassr', 'alnassr'] },
  { name: 'Sénégal', aliases: ['senegal', 'sénégal'] },
  { name: 'Maroc', aliases: ['maroc'] },
  { name: 'Côte d\'Ivoire', aliases: ["cote d'ivoire", "côte d'ivoire"] },
  { name: 'Cameroun', aliases: ['cameroun'] },
  { name: 'Mali', aliases: ['mali'] },
  { name: 'Guinée', aliases: ['guinee', 'guinée'] },
  { name: 'France', aliases: ['france', 'equipe de france', 'équipe de france'] },
  { name: 'Brésil', aliases: ['bresil', 'brésil', 'brazil'] },
  { name: 'Argentine', aliases: ['argentine'] },
  { name: 'Portugal', aliases: ['portugal'] },
  { name: 'Angleterre', aliases: ['angleterre'] },
  { name: 'Allemagne', aliases: ['allemagne'] },
  { name: 'Espagne', aliases: ['espagne'] },
  { name: 'Italie', aliases: ['italie'] },
  { name: 'Pays-Bas', aliases: ['pays-bas', 'pays bas', 'hollande'] },
];

function detectClub(text: string): string | null {
  const lower = ` ${stripAccents(text.toLowerCase())} `;
  let best: { name: string; len: number } | null = null;
  for (const club of CLUBS) {
    for (const alias of club.aliases) {
      const a = stripAccents(alias.toLowerCase());
      const re = new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
      if (re.test(lower) && (!best || a.length > best.len)) {
        best = { name: club.name, len: a.length };
      }
    }
  }
  return best?.name ?? null;
}

function detectSeason(text: string): string | null {
  // « 2025/26 », « 2025-2026 », « 2025 2026 »
  const pair = text.match(/\b(20\d{2})\s*[/\-]\s*(\d{2,4})\b/);
  if (pair) {
    const end = pair[2].length === 4 ? pair[2].slice(2) : pair[2];
    return `${pair[1]}/${end}`;
  }
  const single = text.match(/\b(202[0-9]|203[0-9])\b/);
  return single ? single[1] : null;
}

function detectVariant(text: string): string | null {
  const lower = stripAccents(text.toLowerCase());
  if (/\b(exterieur|away)\b/.test(lower)) return 'Extérieur';
  if (/\b(troisieme|third)\b/.test(lower)) return 'Troisième';
  if (/\b(domicile|home)\b/.test(lower)) return 'Domicile';
  return null;
}

/**
 * Nom propre proposé pour un maillot de club/équipe détecté :
 * « Maillot FC Barcelone Domicile 2025/26 ». Null si pas de club reconnu.
 */
export function buildJerseyName(text: string): string | null {
  const club = detectClub(text);
  if (!club) return null;
  const parts = ['Maillot', club];
  const variant = detectVariant(text);
  if (variant) parts.push(variant);
  const season = detectSeason(text);
  if (season) parts.push(season);
  return parts.join(' ');
}

/**
 * Description française propre, générée localement (aucun texte copié
 * d'un site externe, aucune promesse « officiel/authentique »).
 */
export function buildDescription(
  name: string,
  category: string,
  sizes: string[],
): string {
  if (!name) return '';
  const sizeText = sizes.length > 0
    ? ` Tailles disponibles : ${sizes.join(', ')}.`
    : '';
  const intro = category === 'Maillots'
    ? `${name} — maillot de football léger et respirant, coupe confortable pour jouer ou supporter ton équipe au quotidien.`
    : category === 'Équipements sportifs'
      ? `${name} — équipement de sport pratique, prêt pour le terrain.`
      : `${name} — disponible chez Sonko Shop.`;
  const flocage = category === 'Maillots'
    ? ' Flocage nom + numéro disponible (+2 000 FCFA).'
    : '';
  return `${intro}${sizeText} Livraison estimée demain à Dakar si tu commandes avant 17h, offerte dès 50 000 FCFA. Paiement à la livraison ou Wave.${flocage}`;
}

/** Analyse une dictée/description libre et produit un brouillon éditable. */
export function parseProductDescription(input: string): ParsedProductDraft {
  const original = (input || '').trim();
  const missing: string[] = [];
  if (!original) {
    return {
      name: '', category: 'Maillots', description: '',
      price: null, stock: null, sizes: [],
      missing: ['description', 'prix', 'stock'],
    };
  }

  const category = guessCategory(original);
  const stockResult = extractStock(original);
  const sizesResult = extractSizes(stockResult.rest);
  const priceResult = extractPrice(sizesResult.rest);
  // Maillot de club/équipe reconnu : nom propre proposé automatiquement.
  const jerseyName = category === 'Maillots' ? buildJerseyName(original) : null;
  const name = jerseyName || cleanName(priceResult.rest);

  if (!name || name.length < 3) missing.push('nom');
  if (priceResult.price === null) missing.push('prix');
  if (stockResult.stock === null) missing.push('stock');

  const description = buildDescription(name, category, sizesResult.sizes);

  return {
    name,
    category,
    description,
    price: priceResult.price,
    stock: stockResult.stock,
    sizes: sizesResult.sizes,
    missing,
  };
}
