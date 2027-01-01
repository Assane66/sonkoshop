'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { ArrowRight, Flame, LayoutGrid } from 'lucide-react';
import ProductImage from '@/components/ProductImage';
import { db } from '@/lib/firebase';
import { isProductVisible } from '@/lib/product-utils';
import type { Product } from '@/types';

// Page Catégories : grille mobile simple, chaque catégorie avec la photo
// d'un produit réel et le nombre d'articles.
export default function CategoriesPage() {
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
        console.error('Error fetching categories:', error);
        setIsLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  const categories = useMemo(() => {
    const order = ['Maillots', 'Mode', 'Chaussures', 'Équipements sportifs', 'Trophées'];
    const byCategory = new Map<string, Product[]>();
    for (const p of products) {
      const cat = p.category?.trim();
      if (!cat || !p.imageUrls?.[0]) continue;
      byCategory.set(cat, [...(byCategory.get(cat) || []), p]);
    }
    return [...byCategory.entries()]
      .map(([name, items]) => ({ name, count: items.length, image: items[0].imageUrls[0] }))
      .sort((a, b) => {
        const ia = order.indexOf(a.name);
        const ib = order.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || b.count - a.count;
      });
  }, [products]);

  return (
    <div className="container mx-auto px-4 py-8 sm:py-10">
      <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-brand-blue-600">Sonko Shop</p>
      <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Catégories</h1>
      <p className="mt-2 text-muted-foreground">Choisis une catégorie, les prix sont affichés sur chaque produit.</p>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
        <Link
          href="/products"
          className="flex min-h-44 flex-col justify-between rounded-[1.75rem] bg-brand-blue-600 p-5 text-white shadow-sm transition-colors hover:bg-brand-blue-500"
        >
          <LayoutGrid className="h-8 w-8" />
          <span>
            <span className="block text-lg font-black leading-tight">Toute la boutique</span>
            <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-white/85">
              {products.length} article{products.length > 1 ? 's' : ''} <ArrowRight className="h-4 w-4" />
            </span>
          </span>
        </Link>
        <Link
          href="/products?promo=1"
          className="flex min-h-44 flex-col justify-between rounded-[1.75rem] bg-brand-green-600 p-5 text-white shadow-sm transition-colors hover:bg-brand-green-500"
        >
          <Flame className="h-8 w-8" />
          <span>
            <span className="block text-lg font-black leading-tight">Bons plans</span>
            <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-white/85">
              Promotions du moment <ArrowRight className="h-4 w-4" />
            </span>
          </span>
        </Link>

        {isLoading
          ? [...Array(4)].map((_, i) => (
              <div key={i} className="min-h-44 animate-pulse rounded-[1.75rem] bg-secondary" />
            ))
          : categories.map((cat) => (
              <Link
                key={cat.name}
                href={`/products?category=${encodeURIComponent(cat.name)}`}
                className="group overflow-hidden rounded-[1.75rem] border border-border bg-card shadow-sm transition-shadow hover:shadow-lg"
              >
                <span className="product-stage relative block aspect-[4/3] overflow-hidden">
                  <ProductImage
                    src={cat.image}
                    alt={cat.name}
                    width={600}
                    sizes="(max-width: 640px) 50vw, 300px"
                    className="object-contain p-4"
                    loading="lazy"
                  />
                </span>
                <span className="block p-4">
                  <span className="block text-base font-black leading-tight">{cat.name}</span>
                  <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-brand-blue-600">
                    {cat.count} article{cat.count > 1 ? 's' : ''} <ArrowRight className="h-4 w-4" />
                  </span>
                </span>
              </Link>
            ))}
      </div>
    </div>
  );
}
