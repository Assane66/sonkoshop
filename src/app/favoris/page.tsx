'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { Heart } from 'lucide-react';
import ProductCard from '@/components/ProductCard';
import { Button } from '@/components/ui/button';
import { useFavorites } from '@/context/FavoritesContext';
import { db } from '@/lib/firebase';
import { isProductVisible } from '@/lib/product-utils';
import type { Product } from '@/types';

// Page Favoris : produits marqués du cœur, gardés sur le téléphone
// (localStorage via FavoritesContext), sans compte ni inscription.
export default function FavorisPage() {
  const { favoriteIds } = useFavorites();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      query(collection(db, 'products')),
      (snap) => {
        const all = snap.docs
          .map((docSnap) => {
            const data = docSnap.data();
            const imageUrls =
              Array.isArray(data.imageUrls) && data.imageUrls.length > 0
                ? (data.imageUrls as string[])
                : typeof data.imageUrl === 'string'
                  ? [data.imageUrl]
                  : [];
            return { id: docSnap.id, ...data, imageUrls } as Product;
          })
          .filter(isProductVisible);
        setProducts(all);
        setIsLoading(false);
      },
      (error) => {
        console.error('Error fetching favorites:', error);
        setIsLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  const favorites = favoriteIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div className="container mx-auto px-4 py-8 sm:py-10">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-brand-blue-600">Sonko Shop</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Mes favoris</h1>
      <p className="mt-2 text-muted-foreground">
        Les produits que tu as marqués avec le cœur, gardés sur ton téléphone.
      </p>

      {isLoading ? (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-80 animate-pulse rounded-[1.75rem] bg-secondary" />
          ))}
        </div>
      ) : favorites.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {favorites.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="mx-auto mt-10 max-w-lg rounded-[2rem] bg-secondary p-8 text-center sm:p-12">
          <span className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-white ring-8 ring-neutral-950/5">
            <Heart className="h-11 w-11 text-brand-green-600" />
          </span>
          <h2 className="mb-3 text-2xl font-black tracking-tight">Aucun favori pour le moment</h2>
          <p className="mb-8 text-muted-foreground">
            Touche le cœur sur un produit pour le retrouver ici facilement.
          </p>
          <Button
            asChild
            size="lg"
            className="h-12 rounded-full bg-brand-blue-600 px-8 text-base font-bold text-white hover:bg-brand-blue-500"
          >
            <Link href="/products">Voir les produits</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
