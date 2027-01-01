import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, PackageOpen } from 'lucide-react';
import ProductImage from '@/components/ProductImage';
import { listDocuments } from '@/lib/firestore-rest';
import { isProductVisible, summarizeCategories } from '@/lib/product-utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Catégories — Sonko Shop',
  description: 'Catégories Sonko Shop à Dakar, Sénégal : t-shirts, ensembles, joggings, pantalons, sweats et maillots, prix en FCFA, commande sans compte et paiement Wave.',
  alternates: { canonical: '/categories' },
};

/**
 * Catégories réelles de la boutique : cartes photo, seules
 * les familles qui contiennent des produits visibles sont montrées.
 */
export default async function CategoriesPage() {
  let products: Awaited<ReturnType<typeof listDocuments>> = [];
  try {
    products = await listDocuments('products', 300);
  } catch (error) {
    console.error('Error fetching products for categories:', error);
  }
  const visible = products.filter(isProductVisible);
  const categories = summarizeCategories(visible);

  return (
    <div className="bg-white text-neutral-950">
      <div className="container mx-auto px-4 pb-36 pt-6 md:pb-16 md:pt-10">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Catégories</h1>
        <p className="mt-1 text-sm text-muted-foreground">Choisis une famille de produits.</p>

        {categories.length > 0 ? (
          <>
          <nav aria-label="Catégories rapides" className="mt-5 flex gap-2 overflow-x-auto pb-1">
            <Link href="/products" className="apple-pressable flex min-h-11 shrink-0 items-center rounded-full bg-brand-green-600 px-4 text-sm font-bold text-white">Tout</Link>
            {categories.map((c) => (
              <Link key={c.name} href={`/products?category=${encodeURIComponent(c.name)}`} className="apple-pressable flex min-h-11 shrink-0 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900">{c.name}</Link>
            ))}
          </nav>
          <div className="mt-5 space-y-3 sm:space-y-4">
            {categories.map((category, i) => (
              <Link key={category.name} href={`/products?category=${encodeURIComponent(category.name)}`} className={`apple-card relative flex min-h-[132px] items-center overflow-hidden rounded-[1.75rem] ring-1 ring-border ${i % 2 === 0 ? 'bg-brand-green-50' : 'bg-brand-blue-50'}`}>
                <span aria-hidden className="pointer-events-none absolute -left-1 top-1/2 -translate-y-1/2 whitespace-nowrap text-6xl font-black uppercase tracking-tight text-neutral-950/5">{category.name}</span>
                <span className="relative z-10 min-w-0 flex-1 px-5 py-5">
                  <span className="block break-words text-xl font-black tracking-tight text-neutral-950">{category.name}</span>
                  <span className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-sm font-bold text-brand-blue-600 ring-1 ring-border">Voir <ArrowRight className="h-4 w-4" aria-hidden /></span>
                </span>
                <span className="relative block h-[132px] w-32 shrink-0 product-photo-bg sm:w-44">
                  {category.image && <ProductImage src={category.image} alt={`${category.name} chez Sonko Shop à Dakar, Sénégal`} width={600} sizes="176px" className="object-contain" loading="lazy" />}
                </span>
              </Link>
            ))}
          </div>
          </>
        ) : (
          <div className="py-16 text-center">
            <PackageOpen className="mx-auto mb-3 h-10 w-10 text-muted-foreground" aria-hidden />
            <p className="font-semibold">Aucune catégorie pour le moment.</p>
            <Link
              href="/products"
              className="apple-pressable mt-4 inline-flex min-h-12 items-center rounded-full bg-brand-green-600 px-6 font-bold text-white"
            >
              Voir tous les produits
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
