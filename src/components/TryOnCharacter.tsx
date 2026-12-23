'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { MoveHorizontal, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { optimizeCloudinaryUrl } from '@/lib/utils';
import type { Product } from '@/types';

interface TryOnCharacterProps {
  product: Product;
  /** Maillot floquable (seul cas où un dos est fabriqué sans 2e photo). */
  flockable?: boolean;
  flockName?: string;
  flockNumber?: string;
  flockEnabled?: boolean;
}

/**
 * Essayage léger : un mannequin photo TORSE NU (face/dos, aucun
 * vêtement de base) qui porte directement le produit, superposé en
 * opaque et découpé dans les limites de son corps (épaules, manches
 * courtes sur les bras, ourlet courbe à la ceinture), à sa taille.
 *
 * Règle photos (décision boutique) :
 * - 2 photos produit : imageUrls[0] = devant porté de face,
 *   imageUrls[1] = derrière porté de dos, rotation complète.
 * - 1 seule photo : face uniquement, on ne fabrique pas de dos à
 *   partir de la photo de face. Exception : maillot floquable, où le
 *   dos montre l'aperçu nom/numéro sur un panneau uni couleur du
 *   maillot (lavis flouté). Haut non floquable à 1 photo : pas de
 *   bouton Dos, rotation limitée à la face.
 *
 * Rotation au glisser en CSS 3D (rotateY), aucun moteur 3D lourd.
 * Limite honnête : superposition d'image, pas un vrai modèle 3D du
 * vêtement — le rendu dépend de la photo produit (fond clair = meilleur).
 */
export default function TryOnCharacter({
  product,
  flockable = false,
  flockName = '',
  flockNumber = '',
  flockEnabled = false,
}: TryOnCharacterProps) {
  const frontImageUrl = product.imageUrls?.[0] || '';
  const backImageUrl = product.imageUrls?.[1] || '';
  const hasRealBack = Boolean(backImageUrl);
  // Dos affichable : vraie photo derrière, ou panneau flocage maillot.
  const hasBack = hasRealBack || flockable;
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
    const next = dragRef.current.startAngle + (e.clientX - dragRef.current.startX) * 0.7;
    // Sans dos affichable : petit balancement de face seulement,
    // jamais de rotation vers un faux dos.
    setAngle(hasBack ? next : Math.max(-32, Math.min(32, next)));
  };
  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
    // On se recale en douceur sur la face ou le dos le plus proche.
    setAngle((a) => (hasBack ? Math.round(a / 180) * 180 : 0));
  };

  const garment = (back: boolean) => (
    <div
      aria-hidden
      className="tryon-garment absolute overflow-hidden"
      style={{ left: '22%', top: '12.2%', width: '56%', height: '37.3%' }}
    >
      <Image
        src={optimizeCloudinaryUrl(back && hasRealBack ? backImageUrl : frontImageUrl, 600)}
        alt=""
        fill
        sizes="320px"
        className="object-cover"
        style={
          back && !hasRealBack
            ? {
                // Dos flocage sans photo derrière : panneau uni couleur
                // du maillot (lavis flouté), jamais la photo de face nette.
                objectPosition: 'center 30%',
                transform: 'scale(1.5)',
                filter: 'blur(24px) saturate(1.3) contrast(1.05) brightness(1.03)',
              }
            : {
                // Zoom léger seulement : la découpe suit la silhouette
                // du vêtement dans la photo (manches courtes incluses,
                // posées sur le haut des bras nus). Un zoom fort
                // rognait les manches et donnait un panneau sans
                // manches ; vérifié en composite sur le maillot
                // Sénégal (conteneur 56 % × 37,3 %, zoom 1,15).
                objectPosition: 'center 42%',
                transform: 'scale(1.15)',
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
        src={back ? '/character/mannequin-dos.webp' : '/character/mannequin-face.webp'}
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
          {hasBack && (
            <Button
              type="button"
              size="sm"
              variant={showingBack ? 'default' : 'outline'}
              className={showingBack ? 'rounded-full bg-red-600 text-white hover:bg-red-500' : 'rounded-full border-white/30 bg-transparent text-white hover:bg-white hover:text-black'}
              onClick={() => setAngle((a) => Math.round((a - 180) / 360) * 360 + 180)}
            >
              Dos
            </Button>
          )}
        </div>
      </div>

      <div
        role="img"
        aria-label={`Aperçu du produit ${product.name?.trim() || ''} porté par un personnage, ${showingBack ? 'vue de dos' : 'vue de face'}.${hasBack ? ' Glisse horizontalement pour le tourner.' : ''}`}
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
          {hasBack && face(true)}
        </div>
      </div>

      <p className="flex items-center justify-center gap-2 px-5 pb-5 pt-1 text-sm text-white/70">
        <MoveHorizontal className="h-4 w-4" />
        {hasBack ? 'Glisse pour tourner le personnage' : 'Vue de face'}
        {hasBack && <RotateCcw className="ml-1 h-4 w-4" />}
        <span className="text-white/50">Aperçu indicatif</span>
      </p>
    </div>
  );
}
