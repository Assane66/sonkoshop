import Link from 'next/link';
import { ArrowRight, PackageOpen } from 'lucide-react';
import ProductImage from '@/components/ProductImage';
import { listDocuments } from '@/lib/firestore-rest';
import { isProductVisible, summarizeCategories } from '@/lib/product-utils';

export const dynamic = 'force-dynamic';

/**
 * Catégories réelles de la boutique : cartes photo + compteur, seules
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
      <div className="container mx-auto px-4 pb-16 pt-6 md:pt-10">
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">Catégories</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {visible.length > 0
            ? `${visible.length} produit${visible.length > 1 ? 's' : ''} en boutique. Choisis une famille.`
            : 'Choisis une famille de produits.'}
        </p>

        {categories.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {categories.map((category) => (
              <Link
                key={category.name}
                href={`/products?category=${encodeURIComponent(category.name)}`}
                className="block overflow-hidden rounded-3xl border border-border bg-white"
              >
                <span className="relative block aspect-[4/3] w-full bg-neutral-50">
                  {category.image && (
                    <ProductImage
                      src={category.image}
                      alt={category.name}
                      width={600}
                      sizes="(max-width: 640px) 50vw, 300px"
                      className="object-contain"
                      loading="lazy"
                      originalOnly
                    />
                  )}
                </span>
                <span className="flex items-center justify-between gap-2 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{category.name}</span>
                    <span className="block text-sm text-muted-foreground">
                      {category.count} produit{category.count > 1 ? 's' : ''}
                    </span>
                  </span>
                  <ArrowRight className="h-5 w-5 shrink-0 text-brand-blue-600" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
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
