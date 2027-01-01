'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
const KEY = 'sonko-favoris';
type Ctx = { favorites: string[]; toggle: (id: string) => void; isFavorite: (id: string) => boolean };
const FavoritesContext = createContext<Ctx>({ favorites: [], toggle: () => {}, isFavorite: () => false });
export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => { try { setFavorites(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch {} }, []);
  const toggle = (id: string) => setFavorites((prev) => {
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    return next;
  });
  return <FavoritesContext.Provider value={{ favorites, toggle, isFavorite: (id) => favorites.includes(id) }}>{children}</FavoritesContext.Provider>;
}
export const useFavorites = () => useContext(FavoritesContext);
