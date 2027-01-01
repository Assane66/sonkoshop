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
  }, [count, paused, index]);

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
      onMouseEnter={pauseBriefly}
      onFocus={pauseBriefly}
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
        className="apple-hero-slide relative block min-w-0 max-w-full overflow-hidden rounded-[2rem] bg-white ring-1 ring-border"
        aria-label={`Voir ${product.name?.trim() || 'ce produit'}`}
      >
        <span className="relative block aspect-square w-full overflow-hidden product-photo-bg">
          <span aria-hidden className="pointer-events-none absolute left-3 top-3 z-10 flex h-20 w-20 items-center justify-center">
            <svg viewBox="0 0 100 100" className="apple-spin-slow absolute inset-0 h-full w-full text-brand-blue-600">
              <defs><path id="sonko-circle" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" /></defs>
              <text fontSize="11.5" fontWeight="800" letterSpacing="2.5" fill="currentColor"><textPath href="#sonko-circle">SONKO SHOP • DAKAR • SONKO SHOP •</textPath></text>
            </svg>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-green-600 text-sm font-black text-white">S</span>
          </span>
          <span className="apple-float absolute inset-0 block">
          <ProductImage
            src={product.imageUrls[0]}
            alt={`${product.name?.trim() || 'Produit'} chez Sonko Shop à Dakar, Sénégal`}
            width={1000}
            cutoutWidth={600}
            sizes="(max-width: 768px) 92vw, 520px"
            className="object-contain"
            priority
          />
          </span>
        </span>
        <span className="flex min-w-0 items-center justify-between gap-3 px-4 py-3">
          <span className="line-clamp-2 min-w-0 flex-1 break-words font-semibold leading-snug text-neutral-950">{product.name?.trim()}</span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-brand-green-600 px-3 py-1.5 text-base font-black text-white">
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
