'use client';

/**
 * Import temporaire des 9 produits du fournisseur « Cissé et frère »
 * validés par Lélé le 2027-01-01 (prix fournisseur + 2 000 FCFA,
 * t-shirt uni à 3 000 FCFA, stock 5, catégorie Mode).
 * Photos déjà sur Cloudinary (manifest.json).
 * Anti-doublon par slug : relancer ne crée pas de copies.
 * Page à retirer après import confirmé.
 */
import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/lib/firebase';
import { generateSlug } from '@/lib/product-utils';
import { collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import manifest from './manifest.json';

type ManifestProduct = {
  name: string;
  description: string;
  price: number;
  category: string;
  stock: number;
  sizes: string[];
  imageUrls: string[];
  featured: boolean;
  isBonPlan: boolean;
  isActive: boolean;
};

const products = manifest as ManifestProduct[];

export default function AdminImportCissePage() {
  const [result, setResult] = useState<string>('Import en cours...');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const existing = await getDocs(collection(db, 'products'));
        const existingSlugs = new Set(
          existing.docs.map((d) => generateSlug(String(d.data().slug || d.data().name || ''))),
        );
        const toCreate = products.filter((p) => !existingSlugs.has(generateSlug(p.name)));
        const skipped = products.length - toCreate.length;
        if (toCreate.length > 0) {
          const batch = writeBatch(db);
          toCreate.forEach((p) => {
            const ref = doc(collection(db, 'products'));
            batch.set(ref, { ...p, slug: generateSlug(p.name), createdAt: serverTimestamp() });
          });
          await batch.commit();
        }
        setResult(
          `Import terminé : ${toCreate.length} produit(s) ajouté(s), ${skipped} déjà présent(s) ignoré(s). Total en base avant import : ${existing.size}.`,
        );
      } catch (error) {
        console.error('Import Cissé error:', error);
        setResult("L'import a échoué. Vérifie la connexion admin puis recharge la page.");
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Import produits Cissé et frère</h1>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>{products.length} produits, stock 5 chacun, catégorie Mode</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1 text-sm text-muted-foreground">
            {products.map((p) => (
              <li key={p.name}>
                {p.name} — {p.price.toLocaleString('fr-FR')} FCFA — stock {p.stock} —{' '}
                {p.imageUrls.length} photo(s) — tailles {p.sizes.join(', ')}
              </li>
            ))}
          </ul>
          <p className="text-sm font-medium" data-testid="import-result">{result}</p>
        </CardContent>
      </Card>
    </div>
  );
}
