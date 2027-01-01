'use client';
import { Heart } from 'lucide-react';
import { useFavorites } from '@/context/FavoritesContext';
export default function FavoriteButton({ productId, className = '' }: { productId: string; className?: string }) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(productId);
  return (
    <button type="button" aria-label={active ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(productId); }}
      className={`flex h-11 w-11 items-center justify-center rounded-full border border-border bg-white ${className}`}>
      <Heart className={`h-5 w-5 ${active ? 'fill-red-500 text-red-500' : 'text-neutral-700'}`} />
    </button>
  );
}
