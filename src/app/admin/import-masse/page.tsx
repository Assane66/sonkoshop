'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  addDoc, collection, onSnapshot, orderBy, query, serverTimestamp,
} from 'firebase/firestore';
import {
  AlertTriangle, Camera, CheckCircle2, Images, Loader2, RefreshCw,
  ScanEye, Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import ProductImage from '@/components/ProductImage';
import { useToast } from '@/hooks/use-toast';
import { db, getFirebaseAuth } from '@/lib/firebase';
import type { AiProductSuggestion } from '@/lib/ai-product-analysis';
import { uploadProductImageWithProgress } from '@/lib/cloudinary';
import { buildDescription } from '@/lib/product-assistant';
import {
  BULK_IMPORT_CATEGORIES, BULK_SIZE_CHIPS, bulkItemProblems, cleanBulkName,
  fileFingerprint, mapToShopCategory, parseSizes, uniqueSlug,
} from '@/lib/bulk-import';
import { formatFCFA, generateSlug } from '@/lib/product-utils';

const MAX_PHOTOS = 50;
const UPLOAD_CONCURRENCY = 3;
const ANALYZE_CONCURRENCY = 2;

type ItemStatus = 'waiting' | 'uploading' | 'analyzing' | 'ready' | 'error' | 'saving' | 'saved';

interface BulkItem {
  id: string;
  file: File;
  fingerprint: string;
  localUrl: string;
  cloudUrl: string | null;
  progress: number;
  status: ItemStatus;
  error: string;
  aiNote: string;
  selected: boolean;
  name: string;
  description: string;
  category: string;
  price: string;
  stock: string;
  sizes: string;
  duplicateReason: string;
  savedId: string | null;
  savedSlug: string | null;
}

interface ExistingProduct {
  slug: string;
  imageUrls: string[];
}

function statusLabel(item: BulkItem): string {
  switch (item.status) {
    case 'waiting': return 'En attente d’envoi';
    case 'uploading': return `Envoi de la photo… ${item.progress} %`;
    case 'analyzing': return 'L’assistant regarde la photo…';
    case 'ready': return item.aiNote || 'Prêt à vérifier';
    case 'error': return item.error || 'Erreur';
    case 'saving': return 'Enregistrement…';
    case 'saved': return 'Enregistré';
    default: return '';
  }
}

export default function AdminBulkImportPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<BulkItem[]>([]);
  const [categories, setCategories] = useState<string[]>([...BULK_IMPORT_CATEGORIES]);
  const [existing, setExisting] = useState<ExistingProduct[]>([]);
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkStock, setBulkStock] = useState('5');
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkSizes, setBulkSizes] = useState('M, L, XL, 2XL');
  const [publishNow, setPublishNow] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState('');
  const itemsRef = useRef<BulkItem[]>([]);
  itemsRef.current = items;
  const queueRef = useRef<string[]>([]);
  const runningRef = useRef(0);
  const analyzeQueueRef = useRef<string[]>([]);
  const analyzingRef = useRef(0);

  useEffect(() => {
    const unsubCategories = onSnapshot(
      query(collection(db, 'categories'), orderBy('name', 'asc')),
      (snap) => {
        const names = snap.docs
          .map((d) => ((d.data().name as string) || '').trim())
          .filter(Boolean);
        if (names.length > 0) {
          setCategories([...new Set([...BULK_IMPORT_CATEGORIES, ...names])]);
        }
      },
      () => { /* familles par défaut */ },
    );
    const unsubProducts = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        setExisting(snap.docs.map((d) => {
          const data = d.data();
          return {
            slug: (data.slug as string) || generateSlug((data.name as string) || ''),
            imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
          };
        }));
      },
      () => { /* doublons vérifiés seulement dans le lot */ },
    );
    return () => { unsubCategories(); unsubProducts(); };
  }, []);

  const patch = (id: string, changes: Partial<BulkItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  };

  const existingSlugs = useMemo(
    () => new Set(existing.map((p) => p.slug).filter(Boolean)),
    [existing],
  );
  const existingImages = useMemo(
    () => new Set(existing.flatMap((p) => p.imageUrls)),
    [existing],
  );

  /** Doublon probable : même fichier, même photo déjà en boutique, ou même nom. */
  const duplicateReasonFor = (item: BulkItem, all: BulkItem[]): string => {
    if (all.some((other) => other.id !== item.id && other.fingerprint === item.fingerprint)) {
      return 'Même photo choisie deux fois dans ce lot.';
    }
    if (item.cloudUrl && existingImages.has(item.cloudUrl)) {
      return 'Cette photo est déjà dans la boutique.';
    }
    const slug = generateSlug(item.name);
    if (slug && existingSlugs.has(slug)) {
      return 'Un produit avec ce nom existe déjà dans la boutique.';
    }
    if (slug && all.some((other) => other.id !== item.id && generateSlug(other.name) === slug && !other.savedId)) {
      return 'Même nom qu’un autre produit de ce lot (couleur différente ? ajoute la couleur au nom).';
    }
    return '';
  };

  const analyzeItem = async (id: string) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (!item?.cloudUrl) return;
    patch(id, { status: 'analyzing', error: '' });
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error('not-logged-in');
      const idToken = await user.getIdToken();
      const response = await fetch('/api/admin/analyze-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ imageUrl: item.cloudUrl }),
      });
      const data = (await response.json().catch(() => null)) as
        | { suggestion?: AiProductSuggestion; error?: { code?: string; message?: string } }
        | null;
      if (!response.ok || !data?.suggestion) {
        throw new Error(
          data?.error?.code === 'ai_not_configured'
            ? 'Analyse IA non configurée : écris le nom à la main pour cette photo.'
            : (data?.error?.message || 'Analyse impossible : écris le nom à la main.'),
        );
      }
      const suggestion = data.suggestion;
      const name = cleanBulkName(suggestion.name);
      setItems((prev) => prev.map((current) => {
        if (current.id !== id) return current;
        const category = current.category || mapToShopCategory(suggestion.category, name);
        return {
          ...current,
          status: 'ready' as ItemStatus,
          aiNote: 'Nom et description proposés par l’assistant — vérifie.',
          // Ne jamais écraser ce que Lélé a déjà tapé.
          name: current.name || name,
          description: current.description || suggestion.description,
          category,
          sizes: current.sizes
            || (suggestion.suggestedSizes.length > 0
              ? parseSizes(suggestion.suggestedSizes.join(', ')).join(', ')
              : bulkSizes),
        };
      }));
    } catch (error) {
      // La photo reste utilisable : nom/description à écrire à la main.
      setItems((prev) => prev.map((current) => (current.id === id ? {
        ...current,
        status: 'ready' as ItemStatus,
        aiNote: error instanceof Error && error.message !== 'not-logged-in'
          ? error.message
          : 'Analyse impossible : écris le nom à la main pour cette photo.',
        description: current.description || '',
      } : current)));
    }
  };

  const pumpAnalyzeQueue = () => {
    while (analyzingRef.current < ANALYZE_CONCURRENCY && analyzeQueueRef.current.length > 0) {
      const id = analyzeQueueRef.current.shift();
      if (!id) break;
      analyzingRef.current += 1;
      void analyzeItem(id).finally(() => {
        analyzingRef.current -= 1;
        pumpAnalyzeQueue();
      });
    }
  };

  const uploadItem = async (id: string) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (!item) return;
    patch(id, { status: 'uploading', progress: 0, error: '' });
    try {
      const cloudUrl = await uploadProductImageWithProgress(item.file, (percent) => {
        patch(id, { progress: percent });
      });
      patch(id, { cloudUrl, progress: 100, status: 'analyzing' });
      analyzeQueueRef.current.push(id);
      pumpAnalyzeQueue();
    } catch (error) {
      patch(id, {
        status: 'error',
        error: error instanceof Error ? error.message : 'Envoi impossible. Réessaie cette photo.',
      });
    }
  };

  const pumpUploadQueue = () => {
    while (runningRef.current < UPLOAD_CONCURRENCY && queueRef.current.length > 0) {
      const id = queueRef.current.shift();
      if (!id) break;
      runningRef.current += 1;
      void uploadItem(id).finally(() => {
        runningRef.current -= 1;
        pumpUploadQueue();
      });
    }
  };

  const handlePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []).filter((f) => f.type.startsWith('image/'));
    event.target.value = '';
    if (files.length === 0) return;
    const room = MAX_PHOTOS - itemsRef.current.filter((i) => !i.savedId).length;
    if (room <= 0) {
      toast({
        variant: 'destructive',
        title: 'Maximum atteint',
        description: `${MAX_PHOTOS} photos maximum par lot. Enregistre ou retire des photos pour continuer.`,
      });
      return;
    }
    const accepted = files.slice(0, room);
    if (files.length > room) {
      toast({ title: 'Photos limitées', description: `Seules les ${room} premières ont été ajoutées (${MAX_PHOTOS} maximum par lot).` });
    }
    const newItems: BulkItem[] = accepted.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      file,
      fingerprint: fileFingerprint(file),
      localUrl: URL.createObjectURL(file),
      cloudUrl: null,
      progress: 0,
      status: 'waiting',
      error: '',
      aiNote: '',
      selected: true,
      name: '',
      description: '',
      category: bulkCategory,
      price: bulkPrice,
      stock: bulkStock,
      sizes: bulkSizes,
      duplicateReason: '',
      savedId: null,
      savedSlug: null,
    }));
    setItems((prev) => [...prev, ...newItems]);
    queueRef.current.push(...newItems.map((i) => i.id));
    // Laisser l'état se poser avant de lire itemsRef dans la file.
    setTimeout(pumpUploadQueue, 0);
  };

  const removeItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.localUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const retryItem = (item: BulkItem) => {
    if (!item.cloudUrl) {
      patch(item.id, { status: 'waiting', error: '' });
      queueRef.current.push(item.id);
      pumpUploadQueue();
    } else {
      analyzeQueueRef.current.push(item.id);
      pumpAnalyzeQueue();
    }
  };

  /** Applique les réglages du lot : tout, ou seulement les champs vides. */
  const applyBulk = (onlyEmpty: boolean) => {
    setItems((prev) => prev.map((item) => {
      if (item.savedId) return item;
      return {
        ...item,
        price: bulkPrice && (!onlyEmpty || !item.price) ? bulkPrice : item.price,
        stock: bulkStock && (!onlyEmpty || !item.stock) ? bulkStock : item.stock,
        category: bulkCategory && (!onlyEmpty || !item.category) ? bulkCategory : item.category,
        sizes: bulkSizes && (!onlyEmpty || !item.sizes) ? bulkSizes : item.sizes,
      };
    }));
    toast({
      title: 'Réglages appliqués',
      description: onlyEmpty
        ? 'Prix, quantité, catégorie et tailles remplis seulement là où c’était vide.'
        : 'Prix, quantité, catégorie et tailles appliqués à tout le lot.',
    });
  };

  const toggleBulkSize = (size: string) => {
    const current = parseSizes(bulkSizes);
    const next = current.includes(size)
      ? current.filter((s) => s !== size)
      : BULK_SIZE_CHIPS.filter((s) => [...current, size].includes(s));
    setBulkSizes(next.join(', '));
  };

  const withDuplicates = useMemo(
    () => items.map((item) => ({ ...item, duplicateReason: duplicateReasonFor(item, items) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, existingSlugs, existingImages],
  );

  const selectedItems = withDuplicates.filter((i) => i.selected && !i.savedId);
  const readyItems = selectedItems.filter((i) => bulkItemProblems(i).length === 0);
  const uploadingCount = items.filter((i) => i.status === 'uploading' || i.status === 'waiting').length;
  const analyzingCount = items.filter((i) => i.status === 'analyzing').length;
  const savedCount = items.filter((i) => i.savedId).length;

  const saveAll = async () => {
    if (isSaving) return;
    if (readyItems.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Rien à enregistrer',
        description: 'Choisis au moins un produit avec photo envoyée, nom, catégorie, prix et quantité.',
      });
      return;
    }
    setIsSaving(true);
    const takenSlugs = new Set(existingSlugs);
    items.forEach((i) => { if (i.savedSlug) takenSlugs.add(i.savedSlug); });
    let done = 0;
    let failed = 0;
    // Un par un : si un produit échoue, les autres sont quand même enregistrés
    // et l'erreur reste affichée sur sa carte, sans rien perdre.
    for (const item of readyItems) {
      setSaveProgress(`Enregistrement ${done + failed + 1} sur ${readyItems.length} : ${item.name}`);
      patch(item.id, { status: 'saving', error: '' });
      try {
        const name = cleanBulkName(item.name);
        const slug = uniqueSlug(name, takenSlugs);
        takenSlugs.add(slug);
        const sizes = parseSizes(item.sizes);
        const ref = await addDoc(collection(db, 'products'), {
          name,
          slug,
          description: item.description.trim() || buildDescription(name, item.category, sizes),
          price: Number(item.price),
          category: item.category,
          stock: Number(item.stock),
          sizes,
          imageUrls: [item.cloudUrl],
          featured: false,
          isBonPlan: false,
          // Brouillon par défaut : invisible clients jusqu'à activation admin.
          isActive: publishNow,
          createdAt: serverTimestamp(),
        });
        patch(item.id, { status: 'saved', savedId: ref.id, savedSlug: slug, selected: false });
        done += 1;
      } catch (error) {
        console.error('Bulk import save error:', error);
        patch(item.id, {
          status: 'error',
          error: 'Enregistrement impossible pour ce produit. Vérifie ta connexion admin, puis réessaie.',
        });
        failed += 1;
      }
    }
    setSaveProgress('');
    setIsSaving(false);
    toast({
      title: publishNow ? 'Produits publiés' : 'Brouillons enregistrés',
      description: `${done} produit(s) enregistré(s)${failed > 0 ? `, ${failed} en erreur (voir les cartes)` : ''}. ${
        publishNow ? 'Ils sont visibles sur le site.' : 'Ils sont en brouillon : active-les dans Produits quand tu es prêt.'
      }`,
    });
  };

  const clearSaved = () => {
    setItems((prev) => {
      prev.filter((i) => i.savedId).forEach((i) => URL.revokeObjectURL(i.localUrl));
      return prev.filter((i) => !i.savedId);
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Images className="h-6 w-6 text-brand-blue-600" /> Import en masse
        </h1>
        <p className="mt-2 rounded-2xl bg-neutral-900 p-4 font-medium text-white">
          Choisis plusieurs photos d’un coup : chaque photo devient un produit.
          L’assistant propose le nom et la description, toi tu donnes prix, quantité et tailles.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Pas de CSV, pas de ZIP : seulement tes photos de galerie. Chaque couleur = son propre produit.
          L’arrière-plan est supprimé automatiquement. Tu vérifies la liste avant d’enregistrer,
          en brouillon par défaut (invisible pour les clients).
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>1. Choisis les photos</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Label
            htmlFor="bulk-photos"
            className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border p-6 text-center transition-colors hover:border-brand-blue-500"
          >
            <Camera className="h-10 w-10 text-muted-foreground" />
            <span className="font-semibold">Sélectionner plusieurs photos</span>
            <span className="text-sm text-muted-foreground">
              Depuis la galerie du téléphone, {MAX_PHOTOS} maximum par lot. Une photo = un produit.
            </span>
          </Label>
          <Input
            id="bulk-photos"
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handlePhotos}
          />
          {items.length > 0 && (
            <p className="text-sm font-medium">
              {items.length} photo(s) dans le lot
              {uploadingCount > 0 ? ` · envoi en cours : ${uploadingCount}` : ''}
              {analyzingCount > 0 ? ` · analyse en cours : ${analyzingCount}` : ''}
              {savedCount > 0 ? ` · enregistrés : ${savedCount}` : ''}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>2. Réglages pour tout le lot</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="bulk-price">Prix pour tous (FCFA)</Label>
              <Input
                id="bulk-price" type="number" inputMode="numeric" min={0}
                value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)}
                className="min-h-14 text-xl font-bold" placeholder="Ex. 8000"
              />
            </div>
            <div>
              <Label htmlFor="bulk-stock">Quantité pour tous</Label>
              <Input
                id="bulk-stock" type="number" inputMode="numeric" min={0}
                value={bulkStock} onChange={(e) => setBulkStock(e.target.value)}
                className="min-h-14 text-xl font-bold" placeholder="Ex. 5"
              />
            </div>
            <div>
              <Label>Catégorie pour tous</Label>
              <Select value={bulkCategory} onValueChange={setBulkCategory}>
                <SelectTrigger className="min-h-12"><SelectValue placeholder="Laisser l’assistant choisir" /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Tailles pour tous</Label>
              <div className="flex flex-wrap gap-2">
                {BULK_SIZE_CHIPS.map((size) => {
                  const active = parseSizes(bulkSizes).includes(size);
                  return (
                    <button
                      key={size} type="button" aria-pressed={active}
                      onClick={() => toggleBulkSize(size)}
                      className={`min-h-12 min-w-14 rounded-full border-2 px-4 text-base font-bold ${
                        active ? 'border-brand-blue-600 bg-brand-blue-600 text-white' : 'border-border bg-background'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              <Input
                value={bulkSizes} onChange={(e) => setBulkSizes(e.target.value)}
                placeholder="Ou écris : 30, 31, 32 — ou M, L, XL"
                className="mt-2 min-h-12 text-base"
              />
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button type="button" size="lg" className="min-h-14 flex-1 rounded-full font-bold" onClick={() => applyBulk(false)}>
              Appliquer à tout le lot
            </Button>
            <Button type="button" size="lg" variant="outline" className="min-h-14 flex-1 rounded-full font-bold" onClick={() => applyBulk(true)}>
              Remplir seulement les vides
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Les nouvelles photos prennent ces réglages automatiquement. Tu peux ensuite corriger produit par produit.
          </p>
        </CardContent>
      </Card>

      {withDuplicates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>3. Vérifie la liste avant d’enregistrer</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {withDuplicates.map((item, index) => {
              const problems = item.savedId ? [] : bulkItemProblems(item);
              return (
                <article
                  key={item.id}
                  className={`overflow-hidden rounded-3xl border-2 ${item.savedId ? 'border-brand-green-600' : 'border-border'}`}
                >
                  <div className="grid sm:grid-cols-[180px_1fr]">
                    <div className="relative aspect-square bg-[#e7eee4]">
                      {item.cloudUrl ? (
                        <ProductImage
                          src={item.cloudUrl}
                          alt={item.name || `Produit ${index + 1}`}
                          width={600}
                          sizes="240px"
                          className="object-contain p-2"
                          loading="lazy"
                        />
                      ) : (
                        <Image
                          src={item.localUrl}
                          alt={item.name || `Produit ${index + 1}`}
                          fill sizes="240px" className="object-contain p-2" unoptimized
                        />
                      )}
                      <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
                        {index + 1}
                      </span>
                    </div>
                    <div className="space-y-3 p-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                          <Checkbox
                            checked={item.selected}
                            disabled={Boolean(item.savedId) || isSaving}
                            onCheckedChange={(v) => patch(item.id, { selected: v === true })}
                          />
                          Inclure ce produit
                        </label>
                        <span className={`flex items-center gap-1 text-sm font-medium ${item.status === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {(item.status === 'uploading' || item.status === 'analyzing' || item.status === 'saving') && (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          )}
                          {item.status === 'analyzing' && <ScanEye className="h-4 w-4" />}
                          {item.savedId && <CheckCircle2 className="h-4 w-4 text-brand-green-600" />}
                          {statusLabel(item)}
                        </span>
                      </div>

                      {(item.status === 'uploading' || item.status === 'waiting') && (
                        <div className="h-2.5 overflow-hidden rounded-full bg-neutral-200" aria-label={`Envoi ${item.progress} %`}>
                          <div
                            className="h-full rounded-full bg-brand-green-600 transition-all"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      )}

                      {item.duplicateReason && !item.savedId && (
                        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          Doublon possible : {item.duplicateReason} Décoche « Inclure » si tu ne le veux pas,
                          ou corrige le nom (ajoute la couleur).
                        </p>
                      )}
                      {problems.length > 0 && item.selected && (
                        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                          À compléter : <strong>{problems.join(', ')}</strong>.
                        </p>
                      )}

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <Label htmlFor={`name-${item.id}`}>Nom (avec la couleur)</Label>
                          <Input
                            id={`name-${item.id}`} value={item.name}
                            disabled={Boolean(item.savedId)}
                            onChange={(e) => patch(item.id, { name: e.target.value })}
                            className="min-h-12 text-base" placeholder="Ex. Ensemble Jogging Casablanca Beige"
                          />
                        </div>
                        <div>
                          <Label>Catégorie</Label>
                          <Select
                            value={item.category || undefined}
                            disabled={Boolean(item.savedId)}
                            onValueChange={(v) => patch(item.id, { category: v })}
                          >
                            <SelectTrigger className="min-h-12"><SelectValue placeholder="Choisir" /></SelectTrigger>
                            <SelectContent>
                              {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label htmlFor={`price-${item.id}`}>Prix FCFA</Label>
                            <Input
                              id={`price-${item.id}`} type="number" inputMode="numeric" min={0}
                              value={item.price} disabled={Boolean(item.savedId)}
                              onChange={(e) => patch(item.id, { price: e.target.value })}
                              className="min-h-12 text-base font-bold" placeholder="8000"
                            />
                          </div>
                          <div>
                            <Label htmlFor={`stock-${item.id}`}>Quantité</Label>
                            <Input
                              id={`stock-${item.id}`} type="number" inputMode="numeric" min={0}
                              value={item.stock} disabled={Boolean(item.savedId)}
                              onChange={(e) => patch(item.id, { stock: e.target.value })}
                              className="min-h-12 text-base font-bold" placeholder="5"
                            />
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <Label htmlFor={`sizes-${item.id}`}>Tailles</Label>
                          <Input
                            id={`sizes-${item.id}`} value={item.sizes}
                            disabled={Boolean(item.savedId)}
                            onChange={(e) => patch(item.id, { sizes: e.target.value })}
                            className="min-h-12 text-base" placeholder="M, L, XL, 2XL"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <Label htmlFor={`desc-${item.id}`}>Description</Label>
                          <Textarea
                            id={`desc-${item.id}`} rows={2} value={item.description}
                            disabled={Boolean(item.savedId)}
                            onChange={(e) => patch(item.id, { description: e.target.value })}
                            className="text-base"
                            placeholder="L’assistant écrit la description après l’envoi de la photo."
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {item.price && Number(item.price) > 0 && (
                          <span className="rounded-full bg-brand-green-50 px-3 py-1.5 text-sm font-bold text-brand-green-900">
                            {formatFCFA(Number(item.price))}
                          </span>
                        )}
                        {item.status === 'error' && !item.savedId && (
                          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => retryItem(item)}>
                            <RefreshCw className="mr-1 h-4 w-4" /> Réessayer
                          </Button>
                        )}
                        {item.savedSlug && (
                          <Button asChild variant="outline" className="min-h-11 rounded-full">
                            <Link href={publishNow ? `/products/${item.savedSlug}` : '/admin/products'} target="_blank">
                              {publishNow ? 'Voir la fiche' : 'Voir dans Produits'}
                            </Link>
                          </Button>
                        )}
                        {!item.savedId && (
                          <Button
                            type="button" variant="destructive" className="min-h-11 rounded-full"
                            onClick={() => removeItem(item.id)} disabled={isSaving}
                          >
                            <Trash2 className="mr-1 h-4 w-4" /> Retirer
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}

            <div className="space-y-3 rounded-3xl bg-neutral-50 p-4">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
                <Checkbox checked={publishNow} onCheckedChange={(v) => setPublishNow(v === true)} />
                Publier tout de suite (visible pour les clients)
              </label>
              <p className="text-sm text-muted-foreground">
                {publishNow
                  ? 'Les produits cochés et complets seront visibles sur le site immédiatement.'
                  : 'Recommandé : brouillon. Les produits sont enregistrés mais invisibles, tu les actives dans Produits après vérification.'}
              </p>
              {saveProgress && <p className="text-sm font-medium">{saveProgress}</p>}
              <Button
                type="button" size="lg" onClick={saveAll} disabled={isSaving || readyItems.length === 0}
                className="min-h-16 w-full rounded-full bg-brand-blue-600 text-lg font-bold text-white hover:bg-brand-blue-500"
              >
                {isSaving ? (
                  <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Enregistrement en cours…</>
                ) : (
                  publishNow
                    ? `Publier ${readyItems.length} produit(s) prêt(s)`
                    : `Enregistrer ${readyItems.length} brouillon(s) prêt(s)`
                )}
              </Button>
              {selectedItems.length > readyItems.length && (
                <p className="text-sm text-amber-900">
                  {selectedItems.length - readyItems.length} produit(s) coché(s) pas encore prêt(s) :
                  ils restent dans la liste, rien n’est perdu.
                </p>
              )}
              {savedCount > 0 && (
                <Button type="button" variant="outline" size="lg" className="min-h-14 w-full rounded-full" onClick={clearSaved}>
                  Retirer les {savedCount} enregistré(s) de la liste et continuer
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
