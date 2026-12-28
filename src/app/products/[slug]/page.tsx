import React, { cache } from 'react';
import type { Product } from '@/types';
import { getProductBySlugServer, getSuggestedProductsServer } from '@/lib/firestore-rest';
import Link from 'next/link';
import { Metadata, ResolvingMetadata } from 'next';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Zap } from 'lucide-react';
import ProductInteraction from './ProductInteraction';
import ProductCard from '@/components/ProductCard';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, ShieldCheck, Tag } from 'lucide-react';
import { categoryIcons } from '@/types';
import { Badge } from '@/components/ui/badge';
import ProductReviewsSection from '@/components/ProductReviewsSection';


type Props = {
  params: Promise<{ slug: string }>
}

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


export async function generateMetadata(
  { params }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return {
      title: 'Produit non trouvé - Sonko Shop',
      description: 'Ce produit n\'est plus disponible ou le lien est incorrect.',
    }
  }

  const previousImages = (await parent).openGraph?.images || []
  const mainImageUrl = product.imageUrls?.[0] || 'https://res.cloudinary.com/dm6yuokre/image/upload/v1751804945/IMG-20250522-WA0007_2_dfvhk0.jpg';

  return {
    title: `${product.name} - Sonko Shop`,
    description: (product.description || '').substring(0, 155),
    openGraph: {
      title: `${product.name} | Sonko Shop`,
      description: product.description,
      images: [mainImageUrl, ...previousImages],
    },
  }
}


export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) {
    return (
      <div className="page-immersive container mx-auto px-4 py-12"><div className="immersive-hero-band mx-auto max-w-2xl px-6 py-14 text-center">
        <Zap className="mx-auto h-24 w-24 text-destructive mb-4" />
        <h1 className="text-3xl font-black text-white">Produit non trouvé</h1>
        <p className="mt-2 text-white/70">Le produit que vous cherchez n'existe pas ou a été déplacé.</p>
        <Button asChild className="mt-6 rounded-full bg-brand-blue-600 font-bold text-white hover:bg-brand-blue-500">
          <Link href="/products" className="flex items-center"><ArrowLeft className="mr-2 h-4 w-4" />Retour aux produits</Link>
        </Button>
      </div></div>
    );
  }

  const suggestedProducts = await getSuggestedProducts(product);

  const CategoryIconComponent = categoryIcons[product.category as keyof typeof categoryIcons] || categoryIcons["Default"];

  return (
    <div className="page-immersive container mx-auto px-4 py-6 md:py-12">
      <Button variant="outline" asChild className="mb-5 rounded-full font-semibold">
        <Link href="/products" className="flex items-center text-sm"><ArrowLeft className="mr-2 h-4 w-4" />Tous les produits</Link>
      </Button>
      <div className="grid md:grid-cols-2 gap-8 lg:gap-12 items-start">

        <ProductInteraction product={product} />

        <div className="space-y-6">
          <div className="flex justify-between items-start">
            <div>
              {product.category && <Badge variant="secondary" className="mb-2 inline-flex items-center gap-1.5 py-1 px-2.5 text-xs"><CategoryIconComponent className="h-3.5 w-3.5" />{product.category}</Badge>}
              <h1 className="break-words text-2xl font-black tracking-tight sm:text-3xl lg:text-[2.6rem] lg:leading-[1.05]">{product.name}</h1>
            </div>
            <Badge variant={product.stock > 0 ? "default" : "destructive"} className={`text-sm py-1 px-3 ${product.stock > 0 && product.stock <= 10 ? 'bg-yellow-500 text-black' : ''}`}>{product.stock > 0 ? `En Stock (${product.stock})` : "Épuisé"}</Badge>
          </div>
          <p className="text-base text-foreground/80 leading-relaxed">{product.description}</p>
          <Card className="glass-card rounded-[1.75rem]">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-start text-sm text-muted-foreground"><CheckCircle className="mt-0.5 h-5 w-5 shrink-0 mr-2 text-brand-green-500" /><span>Retours sous 7 jours : article non porté, avec étiquettes. Frais de retour à ta charge sauf défaut ou erreur de la boutique. <Link href="/politique-de-retour" className="font-semibold text-brand-blue-600 hover:underline">Voir les conditions</Link></span></div>
              <div className="flex items-start text-sm text-muted-foreground"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 mr-2 text-brand-blue-500" /><span>Paiement à la livraison, en boutique ou via Wave. Livraison offerte dès 50 000 FCFA d'achat.</span></div>
              <div className="flex items-start text-sm text-muted-foreground"><Tag className="mt-0.5 h-5 w-5 shrink-0 mr-2 text-primary" /><span>Commandé avant 17h, livré demain à Dakar. Date estimée affichée avant l'ajout au panier.</span></div>
            </CardContent>
          </Card>
        </div>
      </div>

      <ProductReviewsSection productId={product.id} />

      <Separator className="my-12" />
      <section>
        <p className="mb-2 text-center text-xs font-bold uppercase tracking-[0.3em] text-brand-blue-600">Continue ton style</p><h2 className="mb-8 text-center text-3xl font-black tracking-tight md:text-4xl">Vous aimerez aussi</h2>
        {suggestedProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {suggestedProducts.map((p, i) => (
              <div key={p.id} className="stagger-item" style={{ animationDelay: `${i * 60}ms` }}><ProductCard product={p} /></div>
            ))}
          </div>
        ) : (
          <p className="text-center text-muted-foreground">Aucun produit similaire trouvé.</p>
        )}
      </section>
    </div>
  );
}
