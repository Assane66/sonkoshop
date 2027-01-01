'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { ArrowRight } from 'lucide-react';
import ProductImage from '@/components/ProductImage';
import { db } from '@/lib/firebase';
import { isProductVisible } from '@/lib/product-utils';
import { CATEGORY_ORDER } from '@/lib/categories';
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
    const order = CATEGORY_ORDER as readonly string[];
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
    <div className="mx-auto max-w-3xl bg-white px-4 py-8 text-neutral-900 sm:py-10">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Catégories</h1>
      <div className="mt-6 flex flex-col gap-3">
        <Link href="/products" className="group flex items-center justify-between rounded-3xl bg-neutral-900 p-5 text-white transition-shadow duration-300 hover:shadow-md md:p-7">
          <span>
            <span className="block text-xl font-black tracking-tight md:text-2xl">Toute la boutique</span>
            <span className="mt-1 block text-sm font-medium text-white/70">{products.length} article{products.length > 1 ? 's' : ''}</span>
          </span>
          <ArrowRight className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
        <Link href="/products?promo=1" className="group flex items-center justify-between rounded-3xl bg-brand-green-600 p-5 text-white transition-shadow duration-300 hover:shadow-md md:p-7">
          <span>
            <span className="block text-xl font-black tracking-tight md:text-2xl">Bons plans</span>
            <span className="mt-1 block text-sm font-medium text-white/80">Promotions</span>
          </span>
          <ArrowRight className="h-6 w-6 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
        {isLoading
          ? [...Array(4)].map((_, i) => <div key={i} className="h-28 animate-pulse rounded-3xl bg-neutral-100" />)
          : categories.map((cat) => (
              <Link key={cat.name} href={`/products?category=${encodeURIComponent(cat.name)}`} className="group relative flex items-center justify-between overflow-hidden rounded-3xl bg-neutral-100 transition-shadow duration-300 hover:shadow-md">
                <span className="relative z-10 p-5 md:p-7">
                  <span className="block text-xl font-black tracking-tight md:text-2xl">{cat.name}</span>
                  <span className="mt-1 block text-sm font-medium text-neutral-500">{cat.count} article{cat.count > 1 ? 's' : ''}</span>
                </span>
                <span className="relative block h-28 w-32 shrink-0 sm:h-32 sm:w-44">
                  <ProductImage src={cat.image} alt={cat.name} width={600} sizes="180px" className="object-contain p-3 transition-transform duration-500 ease-out group-hover:scale-105" loading="lazy" />
                </span>
              </Link>
            ))}
      </div>
    </div>
  );
}
