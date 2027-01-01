'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';
import ProductImage from '@/components/ProductImage';

/**
 * Zoom produit en plein écran séparé : toucher la photo de la fiche
 * ouvre cet écran statique fond plein (fond teinté pâle, détourage
 * automatique). Pincement deux doigts, double-toucher pour zoomer /
 * revenir, glisser pour déplacer quand zoomé. Fermer X, Échap ou
 * retour. La fiche derrière ne change pas : un seul prix, aucune
 * animation au scroll, donc aucun retour des traînées.
 */
export default function ProductZoom({
  images,
  initialIndex,
  alt,
  onClose,
}: {
  images: string[];
  initialIndex: number;
  alt: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchStart = useRef<{ dist: number; scale: number } | null>(null);
  const dragStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const lastTap = useRef(0);

  const reset = useCallback(() => { setScale(1); setOffset({ x: 0, y: 0 }); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const clampOffset = (x: number, y: number, s: number) => {
    const max = 220 * (s - 1);
    return { x: Math.max(-max, Math.min(max, x)), y: Math.max(-max, Math.min(max, y)) };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchStart.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), scale };
      dragStart.current = null;
    } else if (pointers.current.size === 1) {
      dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
      const now = Date.now();
      if (now - lastTap.current < 320) {
        // Double-toucher : zoomer x2 ou revenir.
        if (scale > 1) reset();
        else setScale(2);
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinchStart.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const next = Math.max(1, Math.min(3, pinchStart.current.scale * (dist / pinchStart.current.dist)));
      setScale(next);
      if (next === 1) setOffset({ x: 0, y: 0 });
    } else if (pointers.current.size === 1 && dragStart.current && scale > 1) {
      setOffset(clampOffset(
        dragStart.current.ox + e.clientX - dragStart.current.x,
        dragStart.current.oy + e.clientY - dragStart.current.y,
        scale,
      ));
    }
  };

  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchStart.current = null;
    if (pointers.current.size === 0) dragStart.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Zoom : ${alt}`}
      className="apple-zoom-open product-photo-bg fixed inset-0 z-[90] flex flex-col"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-bold text-neutral-800">
          <ZoomIn className="h-5 w-5 text-brand-blue-600" aria-hidden />
          Pince ou double-touche pour zoomer
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer le zoom"
          className="apple-pressable flex min-h-12 min-w-12 items-center justify-center rounded-full bg-white text-neutral-950 ring-1 ring-border"
        >
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>

      <div
        className="relative min-h-0 flex-1 touch-none overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
      >
        <div
          key={images[index]}
          className="apple-zoom-img absolute inset-0"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        >
          <ProductImage
            src={images[index]}
            alt={alt}
            width={1000}
            cutoutWidth={600}
            sizes="100vw"
            className="object-contain"
            priority
            draggable={false}
          />
        </div>
      </div>

      {images.length > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto px-4 py-3" aria-label="Photos du produit">
          {images.map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-pressed={index === i}
              onClick={() => { setIndex(i); reset(); }}
              className={`apple-thumb product-photo-bg relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-white ${
                index === i ? 'border-brand-green-600' : 'border-border'
              }`}
            >
              <ProductImage src={url} alt="" width={600} sizes="64px" className="object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
