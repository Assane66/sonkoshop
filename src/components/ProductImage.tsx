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
}

/**
 * Photo produit détourée automatiquement (arrière-plan supprimé par
 * Cloudinary). La première demande d'une image peut répondre 423 le
 * temps de la génération : on réessaie quelques fois, puis on retombe
 * sur la photo originale. `unoptimized` : l'URL Cloudinary est déjà
 * en f_webp,q_auto et le navigateur doit parler directement à
 * Cloudinary pour les réessais (l'optimiseur Next mettrait l'erreur
 * en cache).
 */
export default function ProductImage({
  src, alt, width = 600, sizes, className, priority, loading, draggable,
}: ProductImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [useFallback, setUseFallback] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setAttempt(0);
    setUseFallback(false);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [src]);

  const currentSrc = useFallback
    ? productImageFallbackUrl(src, width)
    : productImageUrl(src, width);

  return (
    <Image
      key={`${currentSrc}-${attempt}`}
      src={currentSrc}
      alt={alt}
      fill
      sizes={sizes}
      className={className}
      priority={priority}
      loading={priority ? undefined : loading}
      draggable={draggable}
      unoptimized
      onError={() => {
        if (useFallback) return;
        if (attempt < 4) {
          timerRef.current = setTimeout(() => setAttempt((a) => a + 1), 2500);
        } else {
          setUseFallback(true);
        }
      }}
    />
  );
}
