'use client';

/**
 * Nettoyage des données approuvé par Lélé le 2026-12-23.
 * Aperçu complet avant → après, sauvegarde JSON obligatoire avant
 * application, exécution en writeBatch, journal action par action.
 * La logique de matching est dans src/lib/admin-cleanup.ts.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection, deleteField, doc, getDocs, Timestamp, writeBatch, type FieldValue,
} from 'firebase/firestore';
import {
  AlertTriangle, CheckCircle2, Download, Eraser, Loader2, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import {
  buildCleanupPlan, formatCleanupValue, DELETE_FIELD,
  type CleanupAction, type CleanupPlan, type RawDoc,
} from '@/lib/admin-cleanup';

interface Snapshot {
  products: RawDoc[];
  categories: RawDoc[];
  banners: RawDoc[];
}

interface JournalEntry {
  key: string;
  label: string;
  group: string;
  ok: boolean;
  message: string;
}

/** Convertit un document Firestore en objet simple (Timestamp → ISO). */
function toRaw(id: string, data: Record<string, unknown>): RawDoc {
  const out: RawDoc = { id };
  for (const [k, v] of Object.entries(data)) {
    out[k] = v instanceof Timestamp ? v.toDate().toISOString() : v;
  }
  return out;
}

async function loadSnapshot(): Promise<Snapshot> {
  const [products, categories, banners] = await Promise.all([
    getDocs(collection(db, 'products')),
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'banners')),
  ]);
  return {
    products: products.docs.map((d) => toRaw(d.id, d.data())),
    categories: categories.docs.map((d) => toRaw(d.id, d.data())),
    banners: banners.docs.map((d) => toRaw(d.id, d.data())),
  };
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Nom',
  category: 'Catégorie',
  isActive: 'Visible sur le site',
  isBonPlan: 'Badge Bon Plan',
  slug: 'Lien (slug)',
  title: 'Titre',
  subtitle: 'Sous-titre',
  link: 'Lien',
  promotionPercentage: 'Pourcentage promo',
  promotionEndDate: 'Date de fin de promo',
};

export default function AdminNettoyagePage() {
  const { toast } = useToast();
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [plan, setPlan] = useState<CleanupPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backupDone, setBackupDone] = useState(false);
  const [applying, setApplying] = useState(false);
  const [journal, setJournal] = useState<JournalEntry[]>([]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await loadSnapshot();
      setSnapshot(snap);
      setPlan(buildCleanupPlan(snap.products, snap.categories, snap.banners));
    } catch (e) {
      console.error(e);
      setError('Impossible de charger les données. Vérifie ta connexion puis réessaie.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const groups = useMemo(() => {
    if (!plan) return [];
    const map = new Map<string, CleanupAction[]>();
    for (const a of plan.actions) {
      const arr = map.get(a.group) ?? [];
      arr.push(a);
      map.set(a.group, arr);
    }
    return [...map.entries()];
  }, [plan]);

  const downloadBackup = () => {
    if (!snapshot) return;
    const payload = {
      sauvegarde: 'Sonko Shop — avant nettoyage du 2026-12-23',
      date: new Date().toISOString(),
      products: snapshot.products,
      categories: snapshot.categories,
      banners: snapshot.banners,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sonkoshop-sauvegarde-avant-nettoyage-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupDone(true);
    toast({ title: 'Sauvegarde téléchargée', description: 'Garde ce fichier précieusement : il contient tout avant le nettoyage.' });
  };

  const applyCleanup = async () => {
    setApplying(true);
    setJournal([]);
    try {
      // Relecture fraîche + recalcul juste avant d'écrire : si les données
      // ont bougé depuis l'aperçu, le matching protège chaque action.
      const snap = await loadSnapshot();
      const freshPlan = buildCleanupPlan(snap.products, snap.categories, snap.banners);
      const todo = freshPlan.actions.filter((a) => a.status === 'a-faire');

      // Fusionner les écritures par document (un produit peut avoir
      // nom + catégorie + promo à corriger).
      type Op = { collection: string; docId: string; kind: 'update' | 'delete'; data: Record<string, string | number | boolean | FieldValue>; actions: CleanupAction[] };
      const ops = new Map<string, Op>();
      for (const a of todo) {
        const key = `${a.collection}/${a.docId}`;
        const op = ops.get(key) ?? { collection: a.collection, docId: a.docId, kind: a.kind, data: {}, actions: [] };
        if (a.kind === 'delete') op.kind = 'delete';
        for (const ch of a.changes) {
          op.data[ch.field] = ch.after === DELETE_FIELD ? deleteField() : (ch.after as string | number | boolean);
        }
        op.actions.push(a);
        ops.set(key, op);
      }

      const entries: JournalEntry[] = [];
      const opList = [...ops.values()];
      const CHUNK = 400; // limite Firestore : 500 opérations par batch
      for (let i = 0; i < opList.length; i += CHUNK) {
        const chunk = opList.slice(i, i + CHUNK);
        const batch = writeBatch(db);
        for (const op of chunk) {
          const ref = doc(db, op.collection, op.docId);
          if (op.kind === 'delete') batch.delete(ref);
          else batch.update(ref, op.data);
        }
        try {
          await batch.commit();
          for (const op of chunk) {
            for (const a of op.actions) {
              entries.push({ key: a.key, label: a.label, group: a.group, ok: true, message: a.kind === 'delete' ? 'Supprimé' : 'Corrigé' });
            }
          }
        } catch (e) {
          console.error(e);
          for (const op of chunk) {
            for (const a of op.actions) {
              entries.push({ key: a.key, label: a.label, group: a.group, ok: false, message: 'Échec — rien n\'a été écrit pour ce lot, réessaie' });
            }
          }
        }
        setJournal([...entries]);
      }

      const okCount = entries.filter((e) => e.ok).length;
      toast({
        title: okCount === entries.length ? 'Nettoyage terminé' : 'Nettoyage partiel',
        description: `${okCount}/${entries.length} actions appliquées.`,
        variant: okCount === entries.length ? 'default' : 'destructive',
      });
      setBackupDone(false);
      await refresh();
    } catch (e) {
      console.error(e);
      toast({ variant: 'destructive', title: 'Erreur', description: 'Le nettoyage n\'a pas pu démarrer. Rien n\'a été modifié.' });
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Eraser className="h-6 w-6 text-primary" /> Nettoyage des données
        </h1>
        <p className="text-muted-foreground mt-1">
          Corrections approuvées le 23 décembre 2026 : fautes de noms, catégories propres
          (Maillots, Chaussures, Équipements sportifs, Mode, Trophées), les 2 maillots à
          25 000 FCFA masqués, bannière Barça Rose et catégorie Pantalons vide supprimées,
          promos sans date de fin. Aucun prix ni stock n'est touché.
        </p>
      </div>

      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6 flex items-center justify-between gap-4">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" onClick={refresh}><RefreshCw className="mr-2 h-4 w-4" /> Réessayer</Button>
          </CardContent>
        </Card>
      )}

      {plan && snapshot && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {snapshot.products.length} produits · {snapshot.categories.length} catégories · {snapshot.banners.length} bannières
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge>{plan.counts.aFaire} actions à appliquer</Badge>
                <Badge variant="secondary">{plan.counts.dejaPropre} déjà propres</Badge>
                {plan.counts.ignores > 0 && (
                  <Badge variant="destructive">{plan.counts.ignores} ignorées (données changées depuis le plan)</Badge>
                )}
              </div>

              {plan.counts.aFaire === 0 ? (
                <p className="flex items-center gap-2 text-brand-green-700 font-medium">
                  <CheckCircle2 className="h-5 w-5" /> Tout est déjà propre. Rien à appliquer.
                </p>
              ) : (
                <>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button variant="outline" onClick={downloadBackup}>
                      <Download className="mr-2 h-4 w-4" />
                      1. Télécharger la sauvegarde JSON
                      {backupDone && <CheckCircle2 className="ml-2 h-4 w-4 text-brand-green-600" />}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button disabled={!backupDone || applying}>
                          {applying
                            ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            : <ShieldCheck className="mr-2 h-4 w-4" />}
                          2. Appliquer le nettoyage ({plan.counts.aFaire} actions)
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Appliquer le nettoyage ?</AlertDialogTitle>
                          <AlertDialogDescription>
                            {plan.counts.aFaire} corrections seront écrites dans la base :
                            noms, catégories, 2 maillots à 25 000 FCFA masqués (pas supprimés),
                            bannière Barça Rose et catégorie Pantalons vide supprimées.
                            Ta sauvegarde JSON permet de revenir en arrière.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Annuler</AlertDialogCancel>
                          <AlertDialogAction onClick={applyCleanup}>Oui, appliquer</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                  {!backupDone && (
                    <p className="text-sm text-muted-foreground">
                      Le bouton « Appliquer » s'active après le téléchargement de la sauvegarde.
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {journal.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-lg">Journal du nettoyage</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-1 text-sm max-h-72 overflow-y-auto">
                  {journal.map((j) => (
                    <li key={j.key} className="flex items-start gap-2">
                      {j.ok
                        ? <CheckCircle2 className="h-4 w-4 mt-0.5 text-brand-green-600 shrink-0" />
                        : <AlertTriangle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />}
                      <span><strong>{j.label}</strong> — {j.message}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {groups.map(([group, actions]) => {
            const todo = actions.filter((a) => a.status === 'a-faire');
            const ignored = actions.filter((a) => a.status === 'ignore');
            const clean = actions.filter((a) => a.status === 'deja-propre');
            return (
              <Card key={group}>
                <CardHeader>
                  <CardTitle className="text-base flex flex-wrap items-center gap-2">
                    {group}
                    <Badge variant="secondary">{todo.length} à faire</Badge>
                    {clean.length > 0 && <Badge variant="outline">{clean.length} déjà propres</Badge>}
                    {ignored.length > 0 && <Badge variant="destructive">{ignored.length} ignorées</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm">
                    {todo.map((a) => (
                      <li key={a.key} className="border-b last:border-0 pb-2 last:pb-0">
                        <span className="font-medium">{a.label}</span>
                        {a.kind === 'delete' ? (
                          <span className="text-destructive font-medium"> → sera supprimé</span>
                        ) : (
                          <ul className="mt-0.5 space-y-0.5 text-muted-foreground">
                            {a.changes.map((ch) => (
                              <li key={ch.field}>
                                {FIELD_LABELS[ch.field] ?? ch.field} : « {formatCleanupValue(ch.before)} »
                                {' → '}
                                <span className="text-foreground font-medium">« {formatCleanupValue(ch.after)} »</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                    {ignored.map((a) => (
                      <li key={a.key} className="text-destructive">
                        <span className="font-medium">{a.label}</span> — ignoré : {a.reason}
                      </li>
                    ))}
                    {todo.length === 0 && ignored.length === 0 && (
                      <li className="text-muted-foreground flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-brand-green-600" /> Déjà propre.
                      </li>
                    )}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </>
      )}
    </div>
  );
}
