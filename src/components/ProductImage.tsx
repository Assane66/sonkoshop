'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { productImageFallbackUrl, productImageUrl } from '@/lib/cloudinary';

interface ProductImageProps {
  src: string;
  alt: string;
  /** Largeur cible : 600 (cartes/rails) ou 1000 (hero/fiche). */
  width?: number;
  sizes?: string;
  className?: string;
  priority?: boolean;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
  /** Photo originale seule, sans détourage : cartes et listes mobiles
   *  (plus léger, aucun fondu pendant le défilement). */
  originalOnly?: boolean;
  /** Largeur de la version detouree (defaut = width). Sur la fiche,
   *  600 = meme variante que les cartes : deja generee/cachee par
   *  Cloudinary, donc quasi instantanee (mesure 2027-01-01 : 0,5 s
   *  en 600 deja cache, generation 423 plusieurs secondes en 1000). */
  cutoutWidth?: number;
  /** Precharge la version detouree en arriere-plan meme si
   *  originalOnly affiche l'originale : la bascule devient instantanee. */
  preloadCutout?: boolean;
}

// Cache de session : une version détourée déjà générée par Cloudinary
// s'affiche immédiatement aux remontages (hero qui tourne, plein écran),
// et un échec durable n'est pas retenté à chaque carte pendant 5 minutes.
const cutoutReadyCache = new Set<string>();
const cutoutFailedAt = new Map<string, number>();
const FAILED_RETRY_AFTER_MS = 5 * 60 * 1000;
// Réessais patients : la génération Cloudinary peut prendre bien plus
// que quelques secondes. Délais cumulés ≈ 0 / 2 / 4,5 / 8 / 12,5 /
// 18 / 24,5 / 32 s avant d'abandonner (l'originale reste affichée).
const RETRY_DELAYS_MS = [2000, 2500, 3500, 4500, 5500, 6500, 7500];

/**
 * Photo produit détourée automatiquement (arrière-plan supprimé par
 * Cloudinary), en PROGRESSIF :
 * 1. la photo originale s'affiche immédiatement (jamais de vide, jamais
 *    d'image cassée ni de texte alt pendant la génération) ;
 * 2. la version détourée est préchargée en arrière-plan — la première
 *    demande Cloudinary répond 423 le temps de générer, on réessaie
 *    avec backoff jusqu'à ~30 s ;
 * 3. dès qu'elle est prête, bascule en fondu par-dessus l'originale.
 * Si Cloudinary échoue durablement, l'originale propre reste affichée.
 * `unoptimized` : URLs Cloudinary déjà en f_webp/f_auto,q_auto, et le
 * navigateur doit parler directement à Cloudinary (l'optimiseur Next
 * mettrait l'erreur 423 en cache).
 * Le parent doit être `relative` (les deux couches sont en fill).
 */
export default function ProductImage({
  src, alt, width = 600, sizes, className, priority, loading, draggable, originalOnly = false, cutoutWidth, preloadCutout = false,
}: ProductImageProps) {
  const cutoutUrl = productImageUrl(src, cutoutWidth ?? width);
  const originalUrl = productImageFallbackUrl(src, width);
  const hasCutout = cutoutUrl !== originalUrl && cutoutUrl !== src;
  const showCutout = hasCutout && !originalOnly;

  const [cutoutReady, setCutoutReady] = useState(
    () => showCutout && cutoutReadyCache.has(cutoutUrl),
  );
  const [originalFailed, setOriginalFailed] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setOriginalFailed(false);
    if (!hasCutout || (originalOnly && !preloadCutout)) {
      setCutoutReady(false);
      return;
    }
    if (cutoutReadyCache.has(cutoutUrl)) {
      setCutoutReady(true);
      return;
    }
    setCutoutReady(false);
    const failedAt = cutoutFailedAt.get(cutoutUrl);
    if (failedAt && Date.now() - failedAt < FAILED_RETRY_AFTER_MS) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let observer: IntersectionObserver | null = null;

    const tryLoad = (attempt: number) => {
      if (cancelled) return;
      const img = new window.Image();
      img.onload = () => {
        if (cancelled) return;
        cutoutReadyCache.add(cutoutUrl);
        cutoutFailedAt.delete(cutoutUrl);
        setCutoutReady(true);
      };
      img.onerror = () => {
        if (cancelled) return;
        if (attempt < RETRY_DELAYS_MS.length) {
          timer = setTimeout(() => tryLoad(attempt + 1), RETRY_DELAYS_MS[attempt]);
        } else {
          // Échec durable : l'originale reste, on retentera plus tard.
          cutoutFailedAt.set(cutoutUrl, Date.now());
        }
      };
      // Cache-buster léger sur les réessais : certains navigateurs
      // mettent l'erreur 423 en cache pour la même URL.
      img.src = attempt === 0 ? cutoutUrl : `${cutoutUrl}${cutoutUrl.includes('?') ? '&' : '?'}r=${attempt}`;
    };

    // Démarrage immédiat pour les images prioritaires/eager, sinon
    // quand la carte approche du viewport (évite 80 générations d'un coup).
    if (priority || loading === 'eager' || typeof IntersectionObserver === 'undefined' || !wrapRef.current) {
      tryLoad(0);
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            observer?.disconnect();
            tryLoad(0);
          }
        },
        { rootMargin: '400px' },
      );
      observer.observe(wrapRef.current);
    }

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      observer?.disconnect();
    };
  }, [cutoutUrl, hasCutout, originalOnly, preloadCutout, priority, loading]);

  // Une seule couche : bascule directe originale -> détourée quand prête,
  // aucun fondu double couche (suspect des traînées au scroll mobile).
  return (
    <span ref={wrapRef} className="absolute inset-0 block">
      <Image
        src={showCutout && cutoutReady ? cutoutUrl : originalFailed ? src : originalUrl}
        alt={alt}
        fill
        sizes={sizes}
        className={className}
        priority={priority}
        loading={priority ? undefined : loading}
        draggable={draggable}
        unoptimized
        onError={() => { if (!originalFailed) setOriginalFailed(true); }}
      />
    </span>
  );
}
