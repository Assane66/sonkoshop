'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';

const KEY = 'sonko-favoris';

type Ctx = {
  favorites: string[];
  /** Vrai une fois les favoris locaux relus (évite le flash « aucun favori »). */
  favoritesReady: boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  isFavorite: (id: string) => boolean;
};

const FavoritesContext = createContext<Ctx>({
  favorites: [],
  favoritesReady: false,
  toggle: () => {},
  remove: () => {},
  isFavorite: () => false,
});

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoritesReady, setFavoritesReady] = useState(false);

  // Lecture validée (tableau d'identifiants uniques) avant toute écriture,
  // pour ne jamais écraser les favoris sauvegardés au montage.
  useEffect(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (Array.isArray(parsed)) {
        setFavorites([...new Set(parsed.filter((x): x is string => typeof x === 'string' && !!x))]);
      }
    } catch {
      // Favoris illisibles : on repart de zéro sans planter.
    } finally {
      setFavoritesReady(true);
    }
  }, []);

  useEffect(() => {
    if (!favoritesReady) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(favorites));
    } catch {
      // Stockage bloqué : les favoris restent utilisables en mémoire.
    }
  }, [favorites, favoritesReady]);

  const toggle = (id: string) =>
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const remove = (id: string) => setFavorites((prev) => prev.filter((x) => x !== id));

  return (
    <FavoritesContext.Provider
      value={{ favorites, favoritesReady, toggle, remove, isFavorite: (id) => favorites.includes(id) }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export const useFavorites = () => useContext(FavoritesContext);
