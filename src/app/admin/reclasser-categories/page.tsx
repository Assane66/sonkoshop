'use client';

/**
 * Reclassement temporaire demandé par Lélé le 2027-01-01 :
 * de vraies catégories produits au lieu de tout en « Mode ».
 * T-shirts / Ensembles / Maillots / Shorts / Jogging et Pantalons /
 * Sweats / Accessoires / Équipements sportifs.
 * Reclasse chaque produit d'après son nom, aligne la collection
 * categories (ajoute les nouvelles, retire Mode/Chaussures/Trophées).
 * Aucun produit supprimé, prix/stock/photos inchangés. Idempotent.
 * Page à retirer après reclassement confirmé.
 */
import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/lib/firebase';
import { CATEGORY_ORDER } from '@/lib/categories';
import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';

const OLD_CATEGORIES = ['Mode', 'Modes', 'Chaussures', 'Trophées'];

function categoryForName(name: string): string {
  const n = name.trim().toLowerCase();
  if (n.startsWith('ensemble')) return 'Ensembles';
  if (n.startsWith('t-shirt')) return 'T-shirts';
  if (n.startsWith('sweat')) return 'Sweats';
  if (n.startsWith('pantalon') || n.startsWith('jogging')) return 'Jogging et Pantalons';
  if (n.startsWith('maillot')) return 'Maillots';
  if (n.startsWith('short')) return 'Shorts';
  return 'Ensembles';
}

export default function AdminReclasserCategoriesPage() {
  const [result, setResult] = useState<string>('Reclassement en cours...');
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      try {
        const [productsSnap, categoriesSnap] = await Promise.all([
          getDocs(collection(db, 'products')),
          getDocs(collection(db, 'categories')),
        ]);

        const batch = writeBatch(db);
        const counts = new Map<string, number>();
        let changed = 0;
        productsSnap.docs.forEach((d) => {
          const data = d.data();
          const target = categoryForName(String(data.name || ''));
          counts.set(target, (counts.get(target) || 0) + 1);
          if (data.category !== target) {
            batch.update(d.ref, { category: target });
            changed += 1;
          }
        });

        const existingNames = new Set(categoriesSnap.docs.map((d) => String(d.data().name || '')));
        let added = 0;
        CATEGORY_ORDER.forEach((name) => {
          if (!existingNames.has(name)) {
            batch.set(doc(collection(db, 'categories')), { name, iconName: 'Default' });
            added += 1;
          }
        });
        let removed = 0;
        categoriesSnap.docs.forEach((d) => {
          if (OLD_CATEGORIES.includes(String(d.data().name || ''))) {
            batch.delete(d.ref);
            removed += 1;
          }
        });

        await batch.commit();
        const detail = CATEGORY_ORDER
          .filter((name) => (counts.get(name) || 0) > 0)
          .map((name) => `${name} : ${counts.get(name)}`)
          .join(', ');
        setResult(
          `Reclassement terminé : ${changed} produit(s) reclassé(s) sur ${productsSnap.size}. ${detail}. Catégories ajoutées : ${added}, anciennes retirées : ${removed}.`,
        );
      } catch (error) {
        console.error('Reclassement catégories error:', error);
        setResult('Le reclassement a échoué. Vérifie la connexion admin puis recharge la page.');
      }
    })();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Reclassement des catégories</h1>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>T-shirts, Ensembles, Maillots, Shorts, Jogging et Pantalons, Sweats</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm font-medium" data-testid="reclass-result">{result}</p>
        </CardContent>
      </Card>
    </div>
  );
}
