'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { MoveHorizontal, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { optimizeCloudinaryUrl } from '@/lib/utils';
import type { Product } from '@/types';

interface TryOnCharacterProps {
  product: Product;
  /** Image produit actuellement sélectionnée dans la galerie. */
  imageUrl: string;
  flockName?: string;
  flockNumber?: string;
  flockEnabled?: boolean;
}

/**
 * Essayage léger : un personnage photo (face/dos) qui « porte » l'image
 * du produit superposée en opaque sur le torse, découpée au plus près de
 * la silhouette de son t-shirt (épaules arrondies, manches courtes,
 * ourlet courbe). De dos, jamais l'image de face : un lavis de couleur
 * (photo fortement floutée) donne la teinte du tissu sous le flocage.
 * Rotation au glisser en CSS 3D (rotateY), aucun moteur 3D lourd.
 * Limite honnête : c'est une superposition d'image, pas un vrai modèle 3D
 * du vêtement — le rendu dépend de la photo produit (fond clair = meilleur).
 */
export default function TryOnCharacter({
  product,
  imageUrl,
  flockName = '',
  flockNumber = '',
  flockEnabled = false,
}: TryOnCharacterProps) {
  const [angle, setAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startAngle: number } | null>(null);

  // Quand le client active le flocage, on tourne le personnage de dos
  // pour qu'il voie son nom et son numéro en direct.
  useEffect(() => {
    if (flockEnabled) setAngle((a) => a + ((((180 - a) % 360) + 540) % 360) - 180);
  }, [flockEnabled]);

  const normalized = ((angle % 360) + 360) % 360;
  const showingBack = normalized > 90 && normalized < 270;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = { startX: e.clientX, startAngle: angle };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setAngle(dragRef.current.startAngle + (e.clientX - dragRef.current.startX) * 0.7);
  };
  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
    // On se recale en douceur sur la face ou le dos le plus proche.
    setAngle((a) => Math.round(a / 180) * 180);
  };

  const garment = (back: boolean) => (
    <div
      aria-hidden
      className="tryon-garment absolute overflow-hidden"
      style={{ left: '27.5%', top: '16%', width: '45%', height: '34.5%' }}
    >
      <Image
        src={optimizeCloudinaryUrl(imageUrl, 600)}
        alt=""
        fill
        sizes="320px"
        className="object-cover"
        style={
          back
            ? {
                // Dos : lavis de couleur seulement — flou fort pour ne
                // garder que la teinte du tissu, aucun logo reconnaissable.
                objectPosition: 'center 30%',
                transform: 'scale(1.35)',
                filter: 'blur(24px) saturate(1.3) contrast(1.05) brightness(1.03)',
              }
            : {
                objectPosition: 'center 30%',
                transform: 'scale(1.18)',
                filter: 'contrast(1.03) saturate(1.04)',
              }
        }
        draggable={false}
      />
      <div aria-hidden className="tryon-garment-shade absolute inset-0" />
    </div>
  );

  const face = (back: boolean) => (
    <div
      className="tryon-face absolute inset-0 overflow-hidden rounded-[2rem] bg-neutral-100"
      style={back ? { transform: 'rotateY(180deg)' } : undefined}
    >
      <Image
        src={back ? '/character/character-back.webp' : '/character/character-front.webp'}
        alt={back ? 'Personnage de dos portant le produit' : 'Personnage de face portant le produit'}
        fill
        sizes="(max-width: 768px) 92vw, 480px"
        className="object-cover"
        draggable={false}
        priority={false}
      />
      {garment(back)}
      {back && flockEnabled && (flockName.trim() || flockNumber.trim()) && (
        <div aria-hidden className="absolute inset-x-0 top-[27%] flex flex-col items-center">
          {flockName.trim() && (
            <svg viewBox="0 0 200 42" className="w-[36%] overflow-visible">
              <defs>
                <path id="flock-arc" d="M 8 38 Q 100 -6 192 38" fill="none" />
              </defs>
              <text className="flock-text" fontSize="21" fontWeight="900" letterSpacing="2">
                <textPath href="#flock-arc" startOffset="50%" textAnchor="middle">
                  {flockName.trim().toUpperCase().slice(0, 14)}
                </textPath>
              </text>
            </svg>
          )}
          {flockNumber.trim() && (
            <span className="flock-number -mt-0.5 font-black leading-none" style={{ fontSize: 'min(12.5vw, 3.4rem)' }}>
              {flockNumber.trim().slice(0, 2)}
            </span>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="overflow-hidden rounded-[2rem] bg-neutral-950 text-white shadow-xl">
      <div className="flex items-center justify-between px-5 pt-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-red-500">Essayage</p>
          <p className="font-bold">Il le porte pour toi</p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant={showingBack ? 'outline' : 'default'}
            className={showingBack ? 'rounded-full border-white/30 bg-transparent text-white hover:bg-white hover:text-black' : 'rounded-full bg-red-600 text-white hover:bg-red-500'}
            onClick={() => setAngle((a) => Math.round(a / 360) * 360)}
          >
            Face
          </Button>
          <Button
            type="button"
            size="sm"
            variant={showingBack ? 'default' : 'outline'}
            className={showingBack ? 'rounded-full bg-red-600 text-white hover:bg-red-500' : 'rounded-full border-white/30 bg-transparent text-white hover:bg-white hover:text-black'}
            onClick={() => setAngle((a) => Math.round((a - 180) / 360) * 360 + 180)}
          >
            Dos
          </Button>
        </div>
      </div>

      <div
        role="img"
        aria-label={`Aperçu du produit ${product.name?.trim() || ''} porté par un personnage, ${showingBack ? 'vue de dos' : 'vue de face'}. Glisse horizontalement pour le tourner.`}
        className={`tryon-scene relative mx-auto aspect-[2/3] w-full max-w-[430px] touch-pan-y select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className="tryon-inner absolute inset-0"
          style={{
            transform: `rotateY(${angle}deg)`,
            transition: dragging ? 'none' : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {face(false)}
          {face(true)}
        </div>
      </div>

      <p className="flex items-center justify-center gap-2 px-5 pb-5 pt-1 text-sm text-white/70">
        <MoveHorizontal className="h-4 w-4" />
        Glisse pour tourner le personnage
        <RotateCcw className="ml-1 h-4 w-4" />
        <span className="text-white/50">Aperçu indicatif</span>
      </p>
    </div>
  );
}
