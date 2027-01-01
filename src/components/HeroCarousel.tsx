'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ProductImage from '@/components/ProductImage';
import { productImageUrl } from '@/lib/cloudinary';
import { formatFCFA, getProductPricing, productHref } from '@/lib/product-utils';
import type { Product } from '@/types';

/**
 * Grande image d'accueil qui tourne : un produit réel vient, puis un
 * autre, toutes les ~5 secondes, transition douce une seule couche
 * (opacity + léger déplacement, techniques Motion en CSS pur).
 * Pause au toucher / survol / focus, reprise après. Aucune vidéo,
 * aucun overlay bloquant : toute la carte est un lien produit, les
 * indicateurs sont de vrais boutons. prefers-reduced-motion : pas
 * de défilement automatique, changement seulement au toucher des points.
 */
export default function HeroCarousel({ products }: { products: Product[] }) {
  const slides = products.filter((p) => p.imageUrls?.[0]).slice(0, 5);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartX = useRef<number | null>(null);
  const swiped = useRef(false);

  const count = slides.length;
  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      setIndex(((next % count) + count) % count);
    },
    [count],
  );

  // Défilement automatique ~5 s, coupé si mouvement réduit demandé.
  useEffect(() => {
    if (count < 2 || paused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(timer);
  }, [count, paused]);

  // Précharge la prochaine image détourée : la bascule est instantanée.
  useEffect(() => {
    if (count < 2) return;
    const next = slides[(index + 1) % count];
    if (next?.imageUrls?.[0]) {
      const img = new window.Image();
      img.src = productImageUrl(next.imageUrls[0], 600);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count]);

  useEffect(() => () => { if (resumeTimer.current) clearTimeout(resumeTimer.current); }, []);

  if (count === 0) return null;
  const product = slides[Math.min(index, count - 1)];

  const pauseBriefly = () => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), 6000);
  };

  return (
    <div
      onPointerDown={pauseBriefly}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchStartX.current = e.touches[0].clientX; swiped.current = false; }}
      onTouchEnd={(e) => {
        if (touchStartX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        touchStartX.current = null;
        if (Math.abs(dx) > 48) {
          swiped.current = true;
          go(index + (dx < 0 ? 1 : -1));
        }
      }}
    >
      <Link
        key={product.id}
        href={productHref(product)}
        onClick={(e) => { if (swiped.current) { e.preventDefault(); swiped.current = false; } }}
        className="apple-hero-slide block overflow-hidden rounded-3xl bg-white ring-1 ring-border"
        aria-label={`Voir ${product.name?.trim() || 'ce produit'}`}
      >
        <span className="relative block aspect-square w-full product-photo-bg">
          <ProductImage
            src={product.imageUrls[0]}
            alt={product.name?.trim() || 'Produit Sonko Shop'}
            width={1000}
            cutoutWidth={600}
            sizes="(max-width: 768px) 92vw, 520px"
            className="object-contain"
            priority
          />
        </span>
        <span className="flex items-center justify-between gap-3 px-4 py-3">
          <span className="min-w-0 truncate font-semibold text-neutral-950">{product.name?.trim()}</span>
          <span className="shrink-0 text-lg font-black text-brand-green-700">
            {formatFCFA(getProductPricing(product).displayPrice)}
          </span>
        </span>
      </Link>

      {count > 1 && (
        <div className="mt-1 flex items-center justify-center" role="tablist" aria-label="Produits en avant">
          {slides.map((slide, i) => (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Produit ${i + 1} : ${slide.name?.trim() || ''}`}
              onClick={() => { go(i); pauseBriefly(); }}
              className="flex min-h-11 min-w-11 items-center justify-center"
            >
              <span
                aria-hidden
                className={`apple-hero-dot block h-2 rounded-full ${i === index ? 'w-7 bg-white' : 'w-2 bg-white/45'}`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
