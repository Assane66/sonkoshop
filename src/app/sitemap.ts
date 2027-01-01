import { MetadataRoute } from 'next';
import { listDocuments } from '@/lib/firestore-rest';
import { generateSlug, isProductVisible, productHref } from '@/lib/product-utils';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || 'https://sonkoshop.vercel.app').replace(/\/$/, '');

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${baseUrl}/products`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    ...['/categories', '/about', '/contact', '/livraison', '/faq', '/termes-et-conditions', '/politique-de-retour', '/confidentialite'].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.4,
    })),
  ];

  try {
    // Lecture serveur via l'API REST Firestore (le SDK client côté serveur
    // ne répond pas de façon fiable sur Vercel, cf. lib/firestore-rest.ts).
    const products = await listDocuments('products', 300);
    const productPages: MetadataRoute.Sitemap = products
      .filter(isProductVisible)
      .map((data) => {
      const slug = generateSlug(data.slug || data.name || '') || data.id;

      // Boost priority for Senegal jerseys to help with Google sitelinks
      const isSenegalJersey = data.name?.toLowerCase().includes('sénégal') ||
        data.name?.toLowerCase().includes('senegal') ||
        slug.includes('senegal');

      return {
        url: `${baseUrl}${productHref(data)}`,
        lastModified: (() => { const raw = (data as any).updatedAt || data.createdAt; const sec = raw && typeof raw === 'object' ? raw.seconds : undefined; return sec ? new Date(sec * 1000) : new Date(); })(),
        changeFrequency: 'weekly' as const,
        priority: isSenegalJersey ? 0.95 : 0.8,
      };
    });

    // Catégories réelles présentes dans les produits (la collection
    // categories contient des noms avec espaces en trop / sans produits).
    const categoryNames = [...new Set(products.filter(isProductVisible).map((p) => (p.category || '').trim()).filter(Boolean))];
    const categoryPages: MetadataRoute.Sitemap = categoryNames.map((name) => {
      return {
        url: `${baseUrl}/products?category=${encodeURIComponent(name)}`,
        lastModified: new Date(),
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      };
    });

    const all = [...staticPages, ...productPages, ...categoryPages];
    return [...new Map(all.map((entry) => [entry.url, entry])).values()];
  } catch (error) {
    console.error('Error generating sitemap:', error);
    // Return at least static pages if dynamic fetching fails
    return staticPages;
  }
}
