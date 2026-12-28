'use client';

/**
 * Mise à jour demandée par Lélé le 2026-12-28 : tailles M, L, XL, 2XL
 * sur les ensembles (pas de S, rare sur le marché).
 * Sauvegarde restaurable prise avant : sonkoshop-avant-tailles-checkout-2026-12-28.json
 * Idempotent et prudent : ne touche que les produits sans tailles.
 * Un produit avec des tailles différentes est signalé, jamais écrasé.
 * Prix et stock total inchangés.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, getDocs, writeBatch, type QueryDocumentSnapshot } from 'firebase/firestore';

const SIZES = ['M', 'L', 'XL', '2XL'];
const SIZES_LINE = `Tailles disponibles : ${SIZES.join(', ')}.`;

type Row = { id: string; name: string; price: number; stock: number; sizes: string[] };

export default function AdminMajTaillesPage() {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[]>([]);
  const [docs, setDocs] = useState<QueryDocumentSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'products'));
      setDocs(snap.docs);
      setRows(
        snap.docs
          .map((d) => ({
            id: d.id,
            name: String(d.data().name || ''),
            price: Number(d.data().price || 0),
            stock: Number(d.data().stock || 0),
            sizes: Array.isArray(d.data().sizes) ? d.data().sizes.map(String) : [],
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } catch (error) {
      console.error('Maj tailles load error:', error);
      setResult('Lecture impossible. Vérifie ta connexion admin puis recharge.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const empty = rows.filter((r) => r.sizes.length === 0);
  const already = rows.filter((r) => r.sizes.join(',') === SIZES.join(','));
  const different = rows.filter((r) => r.sizes.length > 0 && r.sizes.join(',') !== SIZES.join(','));

  const handleUpdate = async () => {
    if (running || empty.length === 0) return;
    setRunning(true);
    setResult(null);
    try {
      const batch = writeBatch(db);
      let touched = 0;
      for (const d of docs) {
        const data = d.data();
        const sizes = Array.isArray(data.sizes) ? data.sizes.map(String) : [];
        if (sizes.length > 0) continue;
        const description = String(data.description || '');
        batch.update(d.ref, {
          sizes: SIZES,
          ...(description.includes('Tailles disponibles')
            ? {}
            : { description: `${description.trim()} ${SIZES_LINE}`.trim() }),
        });
        touched += 1;
      }
      await batch.commit();
      const message = `${touched} produit(s) mis à jour avec les tailles ${SIZES.join(', ')}. ${different.length} produit(s) avec des tailles différentes laissés intacts.`;
      setResult(message);
      toast({ title: 'Tailles appliquées', description: message });
      await load();
    } catch (error) {
      console.error('Maj tailles error:', error);
      const message = "La mise à jour a échoué. Vérifie ta connexion admin puis réessaie.";
      setResult(message);
      toast({ variant: 'destructive', title: 'Mise à jour impossible', description: message });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Tailles des ensembles : M, L, XL, 2XL</h1>
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>
            {loading
              ? 'Lecture des produits…'
              : `${rows.length} produits : ${empty.length} sans tailles, ${already.length} déjà en M/L/XL/2XL, ${different.length} avec des tailles différentes (intacts)`}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Prix et stock total ne changent pas. Seuls les produits sans tailles reçoivent M, L, XL, 2XL.
          </p>
          {different.length > 0 && (
            <ul className="space-y-1 text-sm font-medium text-amber-700">
              {different.map((r) => (
                <li key={r.id}>⚠️ {r.name} — tailles actuelles : {r.sizes.join(', ')} (non écrasées)</li>
              ))}
            </ul>
          )}
          <ul className="max-h-80 space-y-1 overflow-y-auto text-sm text-muted-foreground">
            {rows.map((r) => (
              <li key={r.id}>
                {r.name} — {r.price.toLocaleString('fr-FR')} FCFA — stock {r.stock} — tailles : {r.sizes.length ? r.sizes.join(', ') : 'aucune'}
              </li>
            ))}
          </ul>
          <Button onClick={handleUpdate} disabled={running || loading || empty.length === 0} className="bg-primary hover:bg-primary/90">
            {running ? 'Application en cours...' : empty.length === 0 ? 'Rien à appliquer' : `Appliquer M, L, XL, 2XL à ${empty.length} produits`}
          </Button>
          {result && <p className="text-sm font-medium">{result}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
