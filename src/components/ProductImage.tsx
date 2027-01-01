'use client';

import { useState } from 'react';
import Image from 'next/image';
import { productImageFallbackUrl, productImageUrl } from '@/lib/cloudinary';

interface ProductImageProps {
  src: string;
  alt: string;
  width?: number;
  sizes?: string;
  className?: string;
  priority?: boolean;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
}

// Photo produit simple : UNE seule image, aucun fondu, aucune double
// couche, aucun observateur. La version détourée Cloudinary s'affiche
// directement ; si elle échoue, bascule une fois sur l'originale.
// (L'ancien système progressif en fondu repeignait au scroll mobile.)
export default function ProductImage({
  src, alt, width = 600, sizes, className, priority, loading, draggable,
}: ProductImageProps) {
  const cutoutUrl = productImageUrl(src, width);
  const originalUrl = productImageFallbackUrl(src, width);
  const [failed, setFailed] = useState(false);
  const url = failed ? originalUrl : cutoutUrl;

  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : loading}
      draggable={draggable}
      unoptimized
      className={className}
      onError={() => { if (!failed) setFailed(true); }}
    />
  );
}
