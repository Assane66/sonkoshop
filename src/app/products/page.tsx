import { Suspense } from 'react';
import type { SiteCategory } from '@/types';
import { listDocuments } from '@/lib/firestore-rest';
import { Metadata } from 'next';
import ProductsPageContent from './ProductsPageContent';
import { Loader2 } from 'lucide-react';

// Re-enabling generateMetadata in a Server Component context at the page level
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ category?: string }> }): Promise<Metadata> {
  const params = await searchParams;
  const categoryName = params?.category;

  if (categoryName) {
    const name = decodeURIComponent(categoryName);
    return {
      title: `${name} à Dakar, Sénégal — Sonko Shop`,
      description: `${name} chez Sonko Shop, Tivaouane Peulh, Rufisque, Dakar. Prix en FCFA, commande sans compte, paiement Wave, livraison ou retrait au Sénégal.`,
      alternates: { canonical: `/products?category=${encodeURIComponent(name)}` },
      openGraph: { title: `${name} — Sonko Shop Dakar`, description: `${name} disponibles chez Sonko Shop au Sénégal, prix en FCFA.`, type: 'website', locale: 'fr_SN' },
    };
  }

  return {
    title: 'Vêtements, ensembles et maillots à Dakar — Sonko Shop',
    description: 'T-shirts, ensembles, joggings, pantalons, sweats et maillots chez Sonko Shop, Tivaouane Peulh, Rufisque, Dakar. Prix en FCFA, commande sans compte, paiement Wave.',
    alternates: { canonical: '/products' },
  };
}

async function getCategories(): Promise<SiteCategory[]> {
  try {
    // API REST Firestore : le SDK client côté serveur ne répond pas de
    // façon fiable sur Vercel (cf. lib/firestore-rest.ts).
    const docs = await listDocuments('categories', 100);
    return docs
      .map(doc => ({ id: doc.id, name: (doc as unknown as { name?: string }).name || '' } as SiteCategory))
      .filter(c => c.name.trim())
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  } catch (error) {
    console.error("Error fetching categories for server component:", error);
    return [];
  }
}

// The main export is now a Server Component
export default async function ProductsPage() {
  const categories = await getCategories();

  return (
    <Suspense fallback={
      <div className="container mx-auto px-4 py-12 text-center">
        <div className="flex flex-col items-center">
          <Loader2 className="h-16 w-16 text-primary animate-spin mb-4" />
          <p className="text-xl text-muted-foreground">Chargement...</p>
        </div>
      </div>
    }>
      <ProductsPageContent initialCategories={categories} />
    </Suspense>
  );
}