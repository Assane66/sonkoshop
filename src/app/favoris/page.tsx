'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Product } from '@/types';
import ProductCard from '@/components/ProductCard';
import { useFavorites } from '@/context/FavoritesContext';
import { isProductVisible } from '@/lib/product-utils';
export default function FavorisPage() {
  const { favorites } = useFavorites();
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    getDocs(collection(db, 'products')).then((snap) => {
      setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Product)).filter(isProductVisible));
    }).catch(() => {}).finally(() => setLoaded(true));
  }, []);
  const favs = products.filter((p) => favorites.includes(p.id));
  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 md:pb-10">
      <h1 className="mb-5 text-2xl font-bold">Mes favoris</h1>
      {!loaded ? <p className="text-muted-foreground">Chargement…</p>
        : favs.length === 0 ? (
          <div className="rounded-2xl border border-border bg-white p-6 text-center">
            <p className="mb-4">Aucun favori pour le moment. Touche le cœur sur un produit pour le garder ici.</p>
            <Link href="/products" className="inline-flex min-h-[48px] items-center rounded-full bg-primary px-6 font-semibold text-white">Voir les produits</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {favs.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
    </div>
  );
}
