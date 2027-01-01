'use client';

/**
 * Correction temporaire demandée par Lélé le 2027-01-01 :
 * chaque couleur = un produit séparé (1 photo, nom avec couleur, prix).
 * Crée les 36 produits couleur (anti-doublon par slug), puis supprime
 * les 9 produits regroupés importés juste avant. Idempotent.
 * Page à retirer après correction confirmée.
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

// Les 9 produits regroupés à supprimer (slugs exacts de l'import précédent).
const GROUPED_SLUGS = [
  't-shirt',
  't-shirt-logo',
  'sweat-a-capuche',
  'sweat-a-capuche-logo',
  'pantalon-cargo',
  'pantalon-large',
  'ensemble-t-shirt-et-pantalon',
  'ensemble-jogging-casablanca',
  'ensemble-jogging-trapstar',
];

export default function AdminImportCisseCouleursPage() {
  const [result, setResult] = useState<string>('Correction en cours...');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const existing = await getDocs(collection(db, 'products'));
        const slugOf = (data: Record<string, unknown>) =>
          generateSlug(String(data.slug || data.name || ''));
        const existingSlugs = new Set(existing.docs.map((d) => slugOf(d.data())));
        const toCreate = products.filter((p) => !existingSlugs.has(generateSlug(p.name)));
        const groupedDocs = existing.docs.filter((d) => GROUPED_SLUGS.includes(slugOf(d.data())));

        if (toCreate.length > 0 || groupedDocs.length > 0) {
          const batch = writeBatch(db);
          toCreate.forEach((p) => {
            const ref = doc(collection(db, 'products'));
            batch.set(ref, { ...p, slug: generateSlug(p.name), createdAt: serverTimestamp() });
          });
          groupedDocs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
        const totalAfter = existing.size + toCreate.length - groupedDocs.length;
        setResult(
          `Correction terminée : ${toCreate.length} produit(s) couleur ajouté(s), ${groupedDocs.length} produit(s) regroupé(s) supprimé(s). Total en base après correction : ${totalAfter}.`,
        );
      } catch (error) {
        console.error('Correction couleurs Cissé error:', error);
        setResult('La correction a échoué. Vérifie la connexion admin puis recharge la page.');
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Correction couleurs Cissé et frère</h1>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>{products.length} produits, une couleur par produit, stock 5 chacun</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1 text-sm text-muted-foreground">
            {products.map((p) => (
              <li key={p.name}>
                {p.name} — {p.price.toLocaleString('fr-FR')} FCFA — stock {p.stock} — tailles{' '}
                {p.sizes.join(', ')}
              </li>
            ))}
          </ul>
          <p className="text-sm font-medium" data-testid="import-result">{result}</p>
        </CardContent>
      </Card>
    </div>
  );
}
