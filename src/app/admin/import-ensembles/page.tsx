'use client';

/**
 * Import en lot des ensembles envoyés par Lélé le 2026-12-27.
 * 9 ensembles à 25 000 FCFA + 15 ensembles à 15 000 FCFA, stock 5 chacun,
 * catégorie Mode. Les photos sont déjà sur Cloudinary (manifest.json).
 * Protection anti-doublon : un produit dont le slug existe déjà en base
 * est ignoré, donc relancer l'import ne crée pas de copies.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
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

export default function AdminImportEnsemblesPage() {
  const { toast } = useToast();
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const count25000 = products.filter((p) => p.price === 25000).length;
  const count15000 = products.filter((p) => p.price === 15000).length;

  const handleImport = async () => {
    if (importing) return;
    setImporting(true);
    setResult(null);
    try {
      const existing = await getDocs(collection(db, 'products'));
      const existingSlugs = new Set(
        existing.docs.map((d) => generateSlug(String(d.data().slug || d.data().name || ''))),
      );
      const toCreate = products.filter((p) => !existingSlugs.has(generateSlug(p.name)));
      const skipped = products.length - toCreate.length;

      for (let i = 0; i < toCreate.length; i += 400) {
        const batch = writeBatch(db);
        toCreate.slice(i, i + 400).forEach((p) => {
          const ref = doc(collection(db, 'products'));
          batch.set(ref, { ...p, slug: generateSlug(p.name), createdAt: serverTimestamp() });
        });
        await batch.commit();
      }

      const message = `${toCreate.length} ensemble(s) importé(s), ${skipped} déjà présent(s) ignoré(s).`;
      setResult(message);
      toast({ title: 'Import terminé', description: message });
    } catch (error) {
      console.error('Import ensembles error:', error);
      const message = "L'import a échoué. Vérifie ta connexion admin puis réessaie.";
      setResult(message);
      toast({ variant: 'destructive', title: 'Import impossible', description: message });
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Import des ensembles</h1>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>
            {products.length} ensembles prêts : {count25000} à 25 000 FCFA, {count15000} à 15 000 FCFA,
            quantité 5 chacun, catégorie Mode
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1 text-sm text-muted-foreground">
            {products.map((p) => (
              <li key={p.name}>
                {p.name} — {p.price.toLocaleString('fr-FR')} FCFA — stock {p.stock} — {p.imageUrls.length} photo(s)
              </li>
            ))}
          </ul>
          <Button onClick={handleImport} disabled={importing} className="bg-primary hover:bg-primary/90">
            {importing ? 'Import en cours...' : `Importer les ${products.length} ensembles`}
          </Button>
          {result && <p className="text-sm font-medium">{result}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
