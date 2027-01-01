// Envoi d'images produit vers Cloudinary (même mécanisme que ProductForm).
// Le preset est un preset d'envoi non signé côté client : ce n'est pas un
// secret, mais il ne doit autoriser que l'envoi d'images dans le dossier
// de la boutique (à vérifier dans les réglages Cloudinary).
const CLOUDINARY_CLOUD_NAME = 'dm6yuokre';
const CLOUDINARY_UPLOAD_PRESET = 'sonko_shop';

export async function uploadProductImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: formData },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.secure_url) {
    throw new Error(
      result?.error?.message || "L'envoi de l'image a échoué. Vérifie ta connexion et réessaie.",
    );
  }
  return result.secure_url as string;
}

export async function uploadProductImages(files: File[]): Promise<string[]> {
  return Promise.all(files.map((file) => uploadProductImage(file)));
}

/**
 * Même envoi, avec progression 0-100 (import en masse admin).
 * XMLHttpRequest car fetch ne donne pas la progression d'envoi.
 */
export function uploadProductImageWithProgress(
  file: File,
  onProgress: (percent: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      let result: { secure_url?: string; error?: { message?: string } } | null = null;
      try { result = JSON.parse(xhr.responseText); } catch { /* réponse illisible */ }
      if (xhr.status >= 200 && xhr.status < 300 && result?.secure_url) {
        onProgress(100);
        resolve(result.secure_url);
      } else {
        reject(new Error(result?.error?.message || "L'envoi de l'image a échoué. Vérifie ta connexion et réessaie."));
      }
    };
    xhr.onerror = () => reject(new Error("L'envoi de l'image a échoué. Vérifie ta connexion et réessaie."));
    xhr.send(formData);
  });
}

// --- Suppression automatique des arrière-plans (photos produit) ---
// Testé le 2026-12-23 sur le cloud dm6yuokre : la transformation
// e_background_removal fonctionne (transparence réelle vérifiée), mais la
// première demande d'une image répond 423 le temps de la génération
// (quelques secondes), puis 200. Le composant ProductImage réessaie donc
// quelques fois avant de retomber sur la photo originale.
// Aucune tâche quotidienne nécessaire : chaque photo, ancienne ou
// nouvellement uploadée, est détourée à l'affichage par cette URL.
// Largeurs limitées à 600/1000 pour partager le cache Cloudinary
// (chaque variante = une génération).
const BG_REMOVAL_ENABLED = true;

function snapWidth(width?: number): number {
  return !width || width > 600 ? 1000 : 600;
}

export function productImageUrl(url: string, width?: number): string {
  if (!BG_REMOVAL_ENABLED || !url || !url.includes('res.cloudinary.com')) return url;
  const parts = url.split('/upload/');
  if (parts.length !== 2) return url;
  // Déjà transformée (vignette générée, etc.) : ne pas empiler.
  if (/^(e_|f_|w_|c_|q_)/.test(parts[1])) return url;
  const w = snapWidth(width);
  // Extension forcée en .webp : transparence + poids léger (~20 Ko
  // contre ~190 Ko en PNG sur l'image testée).
  const path = parts[1].replace(/\.(avif|jpe?g|png|webp|gif)$/i, '.webp');
  return `${parts[0]}/upload/e_background_removal/f_webp,q_auto,w_${w},c_limit/${path}`;
}

export function productImageFallbackUrl(url: string, width?: number): string {
  if (!url || !url.includes('res.cloudinary.com')) return url;
  const parts = url.split('/upload/');
  if (parts.length !== 2) return url;
  const w = snapWidth(width);
  return `${parts[0]}/upload/f_auto,q_auto,w_${w},c_limit/${parts[1]}`;
}
