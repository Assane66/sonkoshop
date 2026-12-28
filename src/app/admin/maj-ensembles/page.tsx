'use client';

/**
 * Mise à jour demandée par Lélé le 2026-12-28 :
 * - les ensembles à 15 000 FCFA passent à 22 000 FCFA ;
 * - ajout de 4 ensembles sport femme à 10 000 FCFA, stock 5, catégorie Mode.
 * Idempotent : relancer ne change plus rien (plus aucun produit à 15 000,
 * et les 4 nouveaux sont ignorés si leur slug existe déjà).
 */
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { generateSlug } from '@/lib/product-utils';
import { collection, doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';

const NEW_PRODUCTS = [
  {
    name: 'Ensemble Sport Femme Orange — T-shirt et Legging',
    description:
      "Ensemble sport femme deux pièces : t-shirt ajusté manches courtes et legging taille haute assorti, en orange vif. Confortable et extensible, parfait pour la salle de sport et le quotidien. Quantité limitée, commande vite sur Sonko Shop.",
    imageUrls: ['https://res.cloudinary.com/dm6yuokre/image/upload/v1798467520/IMG-20261228-WA0011_0_dnpl_m7fgkr.jpg'],
  },
  {
    name: 'Ensemble Sport Femme Rose — T-shirt et Legging',
    description:
      "Ensemble sport femme deux pièces : t-shirt ajusté manches courtes et legging taille haute assorti, en rose. Confortable et extensible, parfait pour la salle de sport et le quotidien. Quantité limitée, commande vite sur Sonko Shop.",
    imageUrls: ['https://res.cloudinary.com/dm6yuokre/image/upload/v1798467522/IMG-20261228-WA0012_1_81ne_tx6t64.jpg'],
  },
  {
    name: 'Ensemble Sport Femme Lilas — T-shirt et Legging',
    description:
      "Ensemble sport femme deux pièces : t-shirt ajusté manches courtes et legging taille haute assorti, en lilas. Confortable et extensible, parfait pour la salle de sport et le quotidien. Quantité limitée, commande vite sur Sonko Shop.",
    imageUrls: ['https://res.cloudinary.com/dm6yuokre/image/upload/v1798467524/IMG-20261228-WA0010_2_bbph_awcim0.jpg'],
  },
  {
    name: 'Ensemble Sport Femme Nike Rose Poudré — T-shirt et Legging',
    description:
      "Ensemble sport femme deux pièces Nike : t-shirt ajusté manches courtes et legging taille haute assorti, en rose poudré avec logo Nike. Confortable et extensible, parfait pour la salle de sport et le quotidien. Quantité limitée, commande vite sur Sonko Shop.",
    imageUrls: ['https://res.cloudinary.com/dm6yuokre/image/upload/v1798467525/IMG-20261228-WA0013_3_lna4_vjilm1.jpg'],
  },
];

export default function AdminMajEnsemblesPage() {
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const handleUpdate = async () => {
    if (running) return;
    setRunning(true);
    setResult(null);
    try {
      const existing = await getDocs(collection(db, 'products'));
      const existingSlugs = new Set(
        existing.docs.map((d) => generateSlug(String(d.data().slug || d.data().name || ''))),
      );
      const toReprice = existing.docs.filter((d) => Number(d.data().price) === 15000);
      const toCreate = NEW_PRODUCTS.filter((p) => !existingSlugs.has(generateSlug(p.name)));

      const batch = writeBatch(db);
      toReprice.forEach((d) => batch.update(d.ref, { price: 22000 }));
      toCreate.forEach((p) => {
        const ref = doc(collection(db, 'products'));
        batch.set(ref, {
          ...p,
          slug: generateSlug(p.name),
          price: 10000,
          category: 'Mode',
          stock: 5,
          sizes: [],
          featured: false,
          isBonPlan: false,
          isActive: true,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();

      const message = `${toReprice.length} ensemble(s) passé(s) de 15 000 à 22 000 FCFA, ${toCreate.length} nouvel(aux) ensemble(s) ajouté(s) à 10 000 FCFA.`;
      setResult(message);
      toast({ title: 'Mise à jour terminée', description: message });
    } catch (error) {
      console.error('Maj ensembles error:', error);
      const message = "La mise à jour a échoué. Vérifie ta connexion admin puis réessaie.";
      setResult(message);
      toast({ variant: 'destructive', title: 'Mise à jour impossible', description: message });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Mise à jour des ensembles</h1>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>
            Ensembles à 15 000 FCFA → 22 000 FCFA, plus 4 ensembles sport femme à 10 000 FCFA (stock 5, catégorie Mode)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <ul className="space-y-1 text-sm text-muted-foreground">
            {NEW_PRODUCTS.map((p) => (
              <li key={p.name}>{p.name} — 10 000 FCFA — stock 5</li>
            ))}
          </ul>
          <Button onClick={handleUpdate} disabled={running} className="bg-primary hover:bg-primary/90">
            {running ? 'Mise à jour en cours...' : 'Appliquer la mise à jour'}
          </Button>
          {result && <p className="text-sm font-medium">{result}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
