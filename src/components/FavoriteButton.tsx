'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useFavorites } from '@/context/FavoritesContext';

export default function FavoriteButton({
  productId,
  productName,
  className = '',
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const [beat, setBeat] = useState(false);
  const active = isFavorite(productId);

  return (
    <button
      type="button"
      aria-label={active ? `Retirer ${productName} des favoris` : `Ajouter ${productName} aux favoris`}
      aria-pressed={active}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(productId);
        setBeat(true);
        window.setTimeout(() => setBeat(false), 450);
      }}
      className={`flex h-11 w-11 items-center justify-center rounded-full bg-white/95 shadow-md ring-1 ring-neutral-950/10 transition-transform active:scale-90 ${className}`}
    >
      <Heart
        className={`h-5 w-5 transition-colors ${beat ? 'heart-beat' : ''} ${
          active ? 'fill-brand-green-600 text-brand-green-600' : 'text-neutral-700'
        }`}
      />
    </button>
  );
}
