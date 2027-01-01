import Link from 'next/link';
import { listDocuments } from '@/lib/firestore-rest';
import { isProductVisible } from '@/lib/product-utils';
export const dynamic = 'force-dynamic';
const ORDER = ['T-shirts', 'Ensembles', 'Maillots', 'Shorts', 'Jogging et Pantalons', 'Sweats', 'Accessoires', 'Équipements sportifs'];
export default async function CategoriesPage() {
  let products: Awaited<ReturnType<typeof listDocuments>> = [];
  try { products = await listDocuments('products', 300); } catch {}
  const counts = new Map<string, number>();
  for (const p of products) {
    if (!isProductVisible(p) || !p.category?.trim()) continue;
    const name = p.category.trim();
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  const cats = [...counts.entries()].sort((a, b) => {
    const ia = ORDER.indexOf(a[0]); const ib = ORDER.indexOf(b[0]);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a[0].localeCompare(b[0]);
  });
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 pt-6 md:pb-10">
      <h1 className="mb-5 text-2xl font-bold">Catégories</h1>
      <div className="flex flex-col gap-3">
        {cats.map(([name, count]) => (
          <Link key={name} href={`/products?category=${encodeURIComponent(name)}`}
            className="flex min-h-[64px] items-center justify-between rounded-2xl border border-border bg-white px-5 py-4 text-lg font-semibold">
            <span>{name}</span>
            <span className="text-sm font-medium text-muted-foreground">{count} produit{count > 1 ? 's' : ''}</span>
          </Link>
        ))}
        {cats.length === 0 && <p className="text-muted-foreground">Aucune catégorie pour le moment.</p>}
      </div>
    </div>
  );
}
