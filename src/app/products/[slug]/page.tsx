import React, { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { Product } from '@/types';
import { getProductBySlugServer, getSuggestedProductsServer } from '@/lib/firestore-rest';
import { formatFCFA, getProductPricing, productHref } from '@/lib/product-utils';
import ProductImage from '@/components/ProductImage';
import ProductInteraction from './ProductInteraction';
import { absoluteUrl } from '@/lib/seo';

type Props = {
  params: Promise<{ slug: string }>;
};

// Lecture serveur via l'API REST Firestore (voir lib/firestore-rest.ts) :
// le SDK client côté serveur Vercel ne répondait pas et toutes les fiches
// affichaient « Produit non trouvé ». cache() déduplique metadata + page.
const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  try {
    return await getProductBySlugServer(slug);
  } catch (error) {
    console.error(`[fiche produit] Échec de lecture Firestore REST pour le slug "${slug}" :`, error);
    return null;
  }
});

async function getSuggestedProducts(product: Product | null): Promise<Product[]> {
  try {
    return await getSuggestedProductsServer(product);
  } catch (error) {
    console.error('[fiche produit] Échec de lecture des suggestions Firestore REST :', error);
    return [];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: 'Produit non trouvé - Sonko Shop',
      description: "Ce produit n'est plus disponible ou le lien est incorrect.",
    };
  }

  const mainImageUrl = product.imageUrls?.[0];
  const pricing = getProductPricing(product);
  const description = `${product.name} chez Sonko Shop à Dakar, Sénégal${product.category ? ` (${product.category})` : ''} : ${formatFCFA(pricing.displayPrice)}. Commande sans compte, paiement Wave, livraison ou retrait à Rufisque. ${(product.description || '').trim()}`.slice(0, 300);
  return {
    title: `${product.name} — ${formatFCFA(pricing.displayPrice)} | Sonko Shop Dakar`,
    description,
    alternates: { canonical: productHref(product) },
    openGraph: {
      title: `${product.name} | Sonko Shop Dakar`,
      description,
      url: absoluteUrl(productHref(product)),
      type: 'website',
      locale: 'fr_SN',
      images: mainImageUrl ? [{ url: mainImageUrl, alt: `${product.name} chez Sonko Shop à Dakar, Sénégal` }] : [],
    },
    twitter: { card: 'summary_large_image', title: `${product.name} | Sonko Shop`, description, images: mainImageUrl ? [mainImageUrl] : [] },
  };
}

/**
 * Fiche produit (phase 2) : page simple et statique, aucun élément fixe,
 * aucune animation. Similaires légers : max 4 cartes simples, photo
 * originale en lazy, aucun bouton imbriqué dans le lien.
 */
export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-10">
        <div className="rounded-3xl border border-border bg-white p-6 text-center sm:p-10">
          <h1 className="text-2xl font-black tracking-tight text-neutral-950">Produit non trouvé</h1>
          <p className="mt-2 text-neutral-600">
            Le produit que tu cherches n&apos;existe plus ou le lien est incorrect.
          </p>
          <Link
            href="/products"
            className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-brand-blue-600 px-6 text-base font-bold text-white"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
            Retour aux produits
          </Link>
        </div>
      </div>
    );
  }

  const suggestedProducts = (await getSuggestedProducts(product)).slice(0, 4);
  const pricing = getProductPricing(product);
  const productSchema = {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name,
    description: (product.description || `${product.name} chez Sonko Shop à Dakar, Sénégal.`).trim(),
    image: product.imageUrls || [], category: product.category || undefined, sku: product.id,
    brand: { '@type': 'Brand', name: 'Sonko Shop' },
    offers: { '@type': 'Offer', url: absoluteUrl(productHref(product)), priceCurrency: 'XOF', price: pricing.displayPrice, availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'ClothingStore', name: 'Sonko Shop' } },
  };
  const breadcrumbSchema = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Accueil', item: absoluteUrl('/') },
    { '@type': 'ListItem', position: 2, name: product.category || 'Produits', item: absoluteUrl(product.category ? `/products?category=${encodeURIComponent(product.category)}` : '/products') },
    { '@type': 'ListItem', position: 3, name: product.name, item: absoluteUrl(productHref(product)) },
  ] };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-4 sm:pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([productSchema, breadcrumbSchema]) }} />
      <Link
        href="/products"
        className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 text-sm font-bold text-neutral-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Tous les produits
      </Link>

      <ProductInteraction product={product} />

      {suggestedProducts.length > 0 && (
        <section className="mt-12" aria-label="Produits similaires">
          <h2 className="text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
            Produits similaires
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {suggestedProducts.map((similar) => {
              const pricing = getProductPricing(similar);
              return (
                <Link
                  key={similar.id}
                  href={productHref(similar)}
                  className="block overflow-hidden rounded-3xl border border-border bg-white"
                  aria-label={`Voir ${similar.name?.trim() || 'ce produit'}`}
                >
                  <span className="relative block aspect-square w-full overflow-hidden product-photo-bg">
                    <ProductImage
                      src={similar.imageUrls?.[0] || ''}
                      alt={`${similar.name?.trim() || 'Produit'} chez Sonko Shop à Dakar, Sénégal`}
                      width={600}
                      sizes="(max-width: 640px) 50vw, 300px"
                      className="object-contain"
                      loading="lazy"
                    />
                  </span>
                  <span className="block px-3 pb-3 pt-3 sm:px-4 sm:pb-4">
                    <span className="line-clamp-3 block min-h-[3.75rem] break-words sm:min-h-[2.5rem] text-sm font-semibold leading-snug text-neutral-900 sm:text-base">
                      {similar.name?.trim()}
                    </span>
                    <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                      <span className="whitespace-nowrap text-base font-black text-neutral-950">
                        {formatFCFA(pricing.displayPrice)}
                      </span>
                      {pricing.isPromo && pricing.originalPrice !== null && (
                        <span className="text-sm text-muted-foreground line-through">
                          {formatFCFA(pricing.originalPrice)}
                        </span>
                      )}
                    </span>
                    {!(similar.stock > 0) && (
                      <span className="mt-1 block text-xs font-bold text-red-600">Épuisé</span>
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
