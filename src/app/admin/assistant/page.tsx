'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import {
  ArrowDown, ArrowUp, Camera, CheckCircle2, Loader2, Mic, MicOff,
  Plus, RefreshCw, ScanEye, Sparkles, Trash2, Wand2,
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
import { uploadProductImage } from '@/lib/cloudinary';
import {
  ASSISTANT_CATEGORIES, buildDescription, parseProductDescription,
} from '@/lib/product-assistant';
import { formatFCFA, generateSlug } from '@/lib/product-utils';

const MAX_PHOTOS = 6;
const SIZE_CHIPS = ['S', 'M', 'L', 'XL', 'XXL'] as const;
const DEFAULT_SIZES = 'M, L, XL, XXL';

interface PhotoItem {
  id: string;
  file: File;
  localUrl: string;
  /** URL Cloudinary une fois envoyée : permet l'aperçu détouré avant publication. */
  cloudUrl: string | null;
  uploading: boolean;
  failed: boolean;
}

interface Draft {
  name: string;
  category: string;
  description: string;
  price: string;
  stock: string;
  sizes: string;
  featured: boolean;
  isBonPlan: boolean;
}

function photoLabel(index: number): string {
  if (index === 0) return 'Devant';
  if (index === 1) return 'Dos';
  return `Détail ${index - 1}`;
}

// Types minimaux pour la reconnaissance vocale du navigateur (Web Speech API).
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognition(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionLike)
    | null;
}

export default function AdminAssistantPage() {
  const { toast } = useToast();
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [dictation, setDictation] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([...ASSISTANT_CATEGORIES]);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // Analyse photo IA : statut, badge, et protection des champs de Lélé.
  const [aiStatus, setAiStatus] = useState<'idle' | 'loading' | 'done' | 'not-configured' | 'error'>('idle');
  const [aiMessage, setAiMessage] = useState('');
  const [aiSuggested, setAiSuggested] = useState(false);
  const [showCutout, setShowCutout] = useState(true);
  /** Champs tapés à la main par Lélé : l'IA ne les écrase jamais. */
  const manualFieldsRef = useRef<Set<string>>(new Set());
  /** Dernière photo déjà analysée automatiquement (évite les boucles). */
  const autoAnalyzedRef = useRef<string | null>(null);

  useEffect(() => {
    setVoiceSupported(getSpeechRecognition() !== null);
    const unsubscribe = onSnapshot(
      query(collection(db, 'categories'), orderBy('name', 'asc')),
      (snap) => {
        const names = snap.docs
          .map((d) => (d.data().name as string) || '')
          .map((n) => n.trim())
          .filter(Boolean);
        if (names.length > 0) {
          setCategories([...new Set([...names, ...ASSISTANT_CATEGORIES])]);
        }
      },
      () => { /* repli silencieux sur les catégories par défaut */ },
    );
    return () => {
      unsubscribe();
      recognitionRef.current?.stop();
    };
  }, []);

  const uploadPhoto = async (item: PhotoItem) => {
    try {
      const cloudUrl = await uploadProductImage(item.file);
      setPhotos((prev) => prev.map((p) => (
        p.id === item.id ? { ...p, cloudUrl, uploading: false, failed: false } : p
      )));
    } catch {
      setPhotos((prev) => prev.map((p) => (
        p.id === item.id ? { ...p, uploading: false, failed: true } : p
      )));
    }
  };

  const handlePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      toast({
        variant: 'destructive',
        title: 'Maximum atteint',
        description: `${MAX_PHOTOS} photos maximum par produit. Retire une photo pour en ajouter une autre.`,
      });
      return;
    }
    const accepted = files.slice(0, room);
    if (files.length > room) {
      toast({ title: 'Photos limitées', description: `Seules les ${room} premières ont été ajoutées (${MAX_PHOTOS} maximum).` });
    }
    // Envoi immédiat vers Cloudinary : l'aperçu détouré (arrière-plan
    // supprimé) est visible avant publication, comme sur la fiche client.
    const items: PhotoItem[] = accepted.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      localUrl: URL.createObjectURL(file),
      cloudUrl: null,
      uploading: true,
      failed: false,
    }));
    setPhotos((prev) => [...prev, ...items]);
    setPublishedSlug(null);
    items.forEach((item) => { void uploadPhoto(item); });
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.localUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const movePhoto = (index: number, direction: -1 | 1) => {
    setPhotos((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  /**
   * Analyse IA de la 1re photo : propose nom, catégorie et description.
   * Ne remplit que les champs vides ou générés automatiquement ;
   * prix, stock et tailles restent à Lélé.
   */
  const analyzePhoto = async (cloudUrl: string) => {
    setAiStatus('loading');
    setAiMessage('');
    try {
      const user = getFirebaseAuth().currentUser;
      if (!user) throw new Error('not-logged-in');
      const idToken = await user.getIdToken();
      const response = await fetch('/api/admin/analyze-product', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ imageUrl: cloudUrl, hint: dictation.trim() || undefined }),
      });
      const data = (await response.json().catch(() => null)) as
        | { suggestion?: AiProductSuggestion; error?: { code?: string; message?: string } }
        | null;
      if (!response.ok || !data?.suggestion) {
        if (data?.error?.code === 'ai_not_configured') {
          setAiStatus('not-configured');
          setAiMessage(
            "Analyse IA non configurée : ajoute la clé Gemini dans Vercel (docs/ASSISTANT-IA.md). En attendant, dicte le produit, ça marche aussi.",
          );
          return;
        }
        throw new Error(data?.error?.message || 'analyse impossible');
      }
      const suggestion = data.suggestion;
      const manual = manualFieldsRef.current;
      setDraft((prev) => {
        const base: Draft = prev ?? {
          name: '', category: 'Maillots', description: '', price: '', stock: '',
          sizes: '', featured: false, isBonPlan: false,
        };
        const stillMissing: string[] = [];
        if (!base.price) stillMissing.push('prix');
        if (!base.stock) stillMissing.push('stock');
        setMissing(stillMissing);
        return {
          ...base,
          name: manual.has('name') && base.name && !/^(t-?shirt|maillot|pull|produit|chaussures?|tissu)$/i.test(base.name.trim()) ? base.name : suggestion.name,
          category: manual.has('category') ? base.category : suggestion.category,
          description: manual.has('description') && base.description
            ? base.description
            : suggestion.description,
          // Tailles : seulement si Lélé n'en a pas encore choisi.
          sizes: base.sizes
            ? base.sizes
            : (suggestion.suggestedSizes.length > 0
                ? suggestion.suggestedSizes.join(', ')
                : (suggestion.category === 'Maillots' ? DEFAULT_SIZES : '')),
        };
      });
      setAiSuggested(true);
      setAiStatus('done');
      setPublishedSlug(null);
      toast({
        title: 'Photo analysée',
        description: "Nom et description proposés par l'IA. Ajoute prix, stock et tailles, vérifie, puis publie.",
      });
    } catch (error) {
      setAiStatus('error');
      setAiMessage(
        error instanceof Error && error.message !== 'not-logged-in'
          ? error.message
          : "Analyse impossible : vérifie ta connexion admin, ou dicte le produit.",
      );
    }
  };

  // Auto-analyse dès que la 1re photo est envoyée (une fois par photo).
  const firstCloudUrl = photos[0]?.cloudUrl ?? null;
  useEffect(() => {
    if (!firstCloudUrl) return;
    if (autoAnalyzedRef.current === firstCloudUrl) return;
    autoAnalyzedRef.current = firstCloudUrl;
    void analyzePhoto(firstCloudUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstCloudUrl]);

  const toggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const Recognition = getSpeechRecognition();
    if (!Recognition) {
      toast({
        variant: 'destructive',
        title: 'Micro non disponible',
        description: "Ce navigateur ne reconnaît pas la voix. Écris la description dans le champ texte, ça marche aussi.",
      });
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'fr-FR';
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) finalText += event.results[i][0].transcript;
      }
      if (finalText.trim()) {
        setDictation((prev) => (prev ? `${prev.trim()} ${finalText.trim()}` : finalText.trim()));
      }
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      const messages: Record<string, string> = {
        'not-allowed': "Le micro est bloqué. Autorise le micro dans le navigateur, ou écris la description.",
        'no-speech': "Je n'ai rien entendu. Réessaie en parlant près du téléphone.",
        'audio-capture': 'Aucun micro trouvé sur cet appareil.',
        network: "La reconnaissance vocale a besoin d'internet. Vérifie ta connexion.",
      };
      toast({
        variant: 'destructive',
        title: 'Problème de micro',
        description: messages[event.error] || 'La dictée a échoué. Tu peux écrire la description.',
      });
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      toast({ variant: 'destructive', title: 'Micro', description: 'Impossible de démarrer le micro.' });
    }
  };

  const analyze = () => {
    if (!dictation.trim()) {
      toast({
        variant: 'destructive',
        title: 'Description vide',
        description: 'Dicte ou écris le produit, par exemple : « Maillot Barcelone domicile 2026, 5 000 francs, tailles de M à XXL, stock 50 ».',
      });
      return;
    }
    const parsed = parseProductDescription(dictation);
    // Si l'IA a déjà proposé nom/description et que la dictée ne donne
    // que prix/tailles/stock, on garde la proposition IA.
    const dictationHasCategory = /maillot|crampon|chaussure|basket|troph|médaille|medaille|ballon|t-shirt|tshirt|polo|pull|tissu|wax|robe|ensemble|survêtement|survetement|short|pantalon|blouson|veste|sweat|hoodie/i.test(dictation);
    setDraft((prev) => ({
      name: prev?.name && (parsed.missing.includes('nom') || (aiSuggested && /^(t-?shirt|maillot|pull|produit|chaussures?|tissu)$/i.test(parsed.name.trim()))) ? prev.name : parsed.name,
      category: !dictationHasCategory && aiSuggested && prev ? prev.category : parsed.category,
      description: aiSuggested && prev?.description && !manualFieldsRef.current.has('description')
        ? prev.description
        : parsed.description,
      // Prix/tailles déjà saisis (enchaînement) conservés si non redictés.
      price: parsed.price !== null ? String(parsed.price) : (prev?.price ?? ''),
      stock: parsed.stock !== null ? String(parsed.stock) : (prev?.stock ?? ''),
      sizes: parsed.sizes.length > 0
        ? parsed.sizes.join(', ')
        : (prev?.sizes || (parsed.category === 'Maillots' ? DEFAULT_SIZES : '')),
      featured: false,
      isBonPlan: false,
    }));
    setMissing(parsed.missing);
    setPublishedSlug(null);
    toast({
      title: 'Aperçu prêt',
      description: parsed.missing.length > 0
        ? `Vérifie l'aperçu et complète : ${parsed.missing.join(', ')}.`
        : "Vérifie l'aperçu, corrige si besoin, puis touche Publier.",
    });
  };

  const toggleSizeChip = (size: string) => {
    if (!draft) return;
    const current = draft.sizes.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    const next = current.includes(size)
      ? current.filter((s) => s !== size)
      : SIZE_CHIPS.filter((s) => [...current, size].includes(s));
    setDraft({ ...draft, sizes: next.join(', ') });
  };

  const regenerateDescription = () => {
    if (!draft) return;
    const sizes = draft.sizes.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    manualFieldsRef.current.delete('description');
    setAiSuggested(false);
    setDraft({ ...draft, description: buildDescription(draft.name.trim(), draft.category, sizes) });
  };

  const publish = async () => {
    if (!draft) return;
    const name = draft.name.trim();
    const price = Number(draft.price);
    const stock = Number(draft.stock);
    if (photos.length === 0) {
      toast({ variant: 'destructive', title: 'Photo manquante', description: 'Ajoute au moins une photo du produit avant de publier.' });
      return;
    }
    if (name.length < 3) {
      toast({ variant: 'destructive', title: 'Nom trop court', description: 'Donne un nom complet au produit.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      toast({ variant: 'destructive', title: 'Prix manquant', description: 'Indique le prix en FCFA, par exemple 5000.' });
      return;
    }
    if (!Number.isFinite(stock) || stock < 0 || draft.stock === '') {
      toast({ variant: 'destructive', title: 'Stock manquant', description: 'Indique combien il en reste (0 si rupture).' });
      return;
    }
    if (!draft.category) {
      toast({ variant: 'destructive', title: 'Catégorie manquante', description: 'Choisis une catégorie.' });
      return;
    }

    setIsPublishing(true);
    try {
      // Photos déjà envoyées à l'ajout ; on réessaie celles en échec.
      const imageUrls: string[] = [];
      for (const photo of photos) {
        imageUrls.push(photo.cloudUrl ?? (await uploadProductImage(photo.file)));
      }
      const slug = generateSlug(name);
      await addDoc(collection(db, 'products'), {
        name,
        slug,
        description: draft.description.trim() || buildDescription(name, draft.category, []),
        price,
        category: draft.category,
        stock,
        sizes: draft.sizes.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
        imageUrls,
        featured: draft.featured,
        isBonPlan: draft.isBonPlan,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      setPublishedSlug(slug);
      toast({ title: 'Produit publié', description: `"${name}" est maintenant visible sur le site.` });
    } catch (error) {
      console.error('Assistant publish error:', error);
      toast({
        variant: 'destructive',
        title: 'Publication impossible',
        description: "Vérifie ta connexion et que tu es bien connecté en admin, puis réessaie. Rien n'a été publié.",
      });
    } finally {
      setIsPublishing(false);
    }
  };

  /** Enchaîner vite : nouveau produit, prix/tailles/catégorie conservés. */
  const addAnother = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.localUrl));
    setPhotos([]);
    setDictation('');
    setMissing([]);
    setPublishedSlug(null);
    setAiStatus('idle');
    setAiMessage('');
    setAiSuggested(false);
    manualFieldsRef.current = new Set();
    autoAnalyzedRef.current = null;
    setDraft((prev) => (prev ? {
      name: '',
      category: prev.category,
      description: '',
      price: prev.price,
      stock: '',
      sizes: prev.sizes || DEFAULT_SIZES,
      featured: false,
      isBonPlan: false,
    } : null));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const draftPrice = draft ? Number(draft.price) : NaN;
  const draftSizes = draft
    ? draft.sizes.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
    : [];
  const mainPhoto = photos[0];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Sparkles className="h-6 w-6 text-brand-blue-600" /> Assistant rapide
        </h1>
        <p className="mt-2 rounded-2xl bg-neutral-900 p-4 font-medium text-white">
          Ajoute la photo : l'IA propose le nom et la description. Toi, donne prix, tailles et stock.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Maillot, pull, t-shirt, tissu : l&apos;assistant regarde la photo et écrit
          la fiche. Exemple de dictée : « 5 000 francs, tailles de M à XXL, stock 50 ».
          L&apos;arrière-plan des photos est supprimé automatiquement.
          Tu vérifies toujours l&apos;aperçu avant publication.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>1. Photos du produit ({photos.length}/{MAX_PHOTOS})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Label
            htmlFor="assistant-photo"
            className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border p-6 text-center transition-colors hover:border-brand-blue-500"
          >
            <Camera className="h-10 w-10 text-muted-foreground" />
            <span className="font-semibold">Ajouter des photos</span>
            <span className="text-sm text-muted-foreground">
              1re photo = devant, 2e = dos, suivantes = détails. Réordonne avec les flèches.
            </span>
          </Label>
          <Input id="assistant-photo" type="file" accept="image/*" multiple className="hidden" onChange={handlePhotos} />
          {photos.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((photo, i) => (
                <div key={photo.id} className="overflow-hidden rounded-2xl border">
                  <div className="product-stage-dark relative aspect-square">
                    {photo.cloudUrl ? (
                      <ProductImage
                        src={photo.cloudUrl}
                        alt={`Photo ${photoLabel(i)}`}
                        width={600}
                        sizes="240px"
                        className="object-contain p-2"
                        loading="eager"
                      />
                    ) : (
                      <Image
                        src={photo.localUrl}
                        alt={`Photo ${photoLabel(i)}`}
                        fill
                        sizes="240px"
                        className="object-contain p-2"
                        unoptimized
                      />
                    )}
                    <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
                      {photoLabel(i)}
                    </span>
                    {photo.uploading && (
                      <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs text-white">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Envoi + détourage…
                      </span>
                    )}
                    {photo.failed && (
                      <button
                        type="button"
                        onClick={() => {
                          setPhotos((prev) => prev.map((p) => (
                            p.id === photo.id ? { ...p, uploading: true, failed: false } : p
                          )));
                          void uploadPhoto(photo);
                        }}
                        className="absolute bottom-2 left-2 flex min-h-9 items-center gap-1 rounded-full bg-brand-blue-600 px-3 py-1 text-xs font-bold text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Réessayer l&apos;envoi
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 p-1.5">
                    <Button
                      type="button" variant="outline" size="icon" className="h-11 w-11 rounded-full"
                      onClick={() => movePhoto(i, -1)} disabled={i === 0}
                      aria-label="Monter cette photo"
                    >
                      <ArrowUp className="h-5 w-5" />
                    </Button>
                    <Button
                      type="button" variant="outline" size="icon" className="h-11 w-11 rounded-full"
                      onClick={() => movePhoto(i, 1)} disabled={i === photos.length - 1}
                      aria-label="Descendre cette photo"
                    >
                      <ArrowDown className="h-5 w-5" />
                    </Button>
                    <Button
                      type="button" variant="destructive" size="icon" className="h-11 w-11 rounded-full"
                      onClick={() => removePhoto(photo.id)}
                      aria-label="Retirer cette photo"
                    >
                      <Trash2 className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {photos.length > 0 && (
        <div className="space-y-3">
          <Button
            type="button"
            onClick={() => { if (firstCloudUrl) void analyzePhoto(firstCloudUrl); }}
            disabled={!firstCloudUrl || aiStatus === 'loading'}
            size="lg"
            className="min-h-14 w-full rounded-full bg-neutral-900 text-base font-bold text-white hover:bg-neutral-700"
          >
            {aiStatus === 'loading' ? (
              <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> L&apos;IA regarde la photo…</>
            ) : (
              <><ScanEye className="mr-2 h-5 w-5" /> Analyser la photo (nom + description auto)</>
            )}
          </Button>
          {!firstCloudUrl && (
            <p className="text-sm text-muted-foreground">Envoi de la photo en cours, l&apos;analyse démarrera toute seule.</p>
          )}
          {aiStatus === 'done' && (
            <p className="rounded-xl bg-violet-50 p-3 text-sm font-medium text-violet-900">
              Nom et description proposés par l&apos;IA — vérifie avant de publier.
              Ajoute ton prix, ton stock et tes tailles ci-dessous.
            </p>
          )}
          {(aiStatus === 'not-configured' || aiStatus === 'error') && aiMessage && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{aiMessage}</p>
          )}
        </div>
      )}

      <Card>
        <CardHeader><CardTitle>2. Prix, tailles, stock — à la voix ou par écrit</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={dictation}
            onChange={(e) => setDictation(e.target.value)}
            rows={3}
            className="text-base"
            placeholder="Ex. : Maillot Arsenal extérieur 2025/26, cinq mille francs, M jusqu'à double XL, stock 30"
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant={isListening ? 'destructive' : 'outline'}
              onClick={toggleVoice}
              size="lg"
              className="min-h-14 flex-1 rounded-full text-base"
            >
              {isListening ? <MicOff className="mr-2 h-5 w-5" /> : <Mic className="mr-2 h-5 w-5" />}
              {isListening ? 'Arrêter le micro' : 'Dicter avec le micro'}
            </Button>
            <Button
              type="button"
              onClick={analyze}
              size="lg"
              className="min-h-14 flex-1 rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500"
            >
              <Wand2 className="mr-2 h-5 w-5" /> Préparer l&apos;aperçu
            </Button>
          </div>
          {isListening && <p className="animate-pulse text-sm font-medium text-brand-blue-600">Je t&apos;écoute… parle maintenant.</p>}
          {!voiceSupported && (
            <p className="text-sm text-muted-foreground">
              La dictée vocale n&apos;est pas disponible dans ce navigateur : écris simplement la description ci-dessus.
            </p>
          )}
        </CardContent>
      </Card>

      {draft && (
        <Card>
          <CardHeader><CardTitle>3. Vérifie, corrige, puis publie</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            {aiSuggested && (
              <p className="flex items-center gap-2 rounded-xl bg-violet-50 p-3 text-sm font-medium text-violet-900">
                <ScanEye className="h-4 w-4 shrink-0" />
                Nom et description proposés par l&apos;IA — vérifie avant de publier.
              </p>
            )}
            {missing.length > 0 && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                À compléter avant publication : <strong>{missing.join(', ')}</strong>.
              </p>
            )}

            {/* Aperçu type fiche client : photo détourée sur scène sombre. */}
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Aperçu photo">
              <button type="button" aria-pressed={showCutout} onClick={() => setShowCutout(true)} className={`min-h-11 rounded-full px-4 text-sm font-bold ${showCutout ? 'bg-brand-green-600 text-white' : 'border border-neutral-300 bg-white text-neutral-900'}`}>Arrière-plan supprimé</button>
              <button type="button" aria-pressed={!showCutout} onClick={() => setShowCutout(false)} className={`min-h-11 rounded-full px-4 text-sm font-bold ${!showCutout ? 'bg-brand-blue-600 text-white' : 'border border-neutral-300 bg-white text-neutral-900'}`}>Photo originale</button>
              <span className="text-sm text-muted-foreground">Le détourage peut prendre quelques secondes. Sur la fiche client mobile, la photo originale reste affichée pour éviter les traînées au défilement.</span>
            </div>
            <div className="overflow-hidden rounded-3xl bg-neutral-950 text-white">
              <div className="product-stage-dark relative aspect-[4/3] sm:aspect-[16/9]">
                {mainPhoto?.cloudUrl ? (
                  <ProductImage
                    src={mainPhoto.cloudUrl}
                    alt={draft.name || 'Aperçu du produit'}
                    width={1000}
                    sizes="(max-width: 640px) 100vw, 720px"
                    className="product-shadow object-contain p-4"
                    loading="eager"
                    originalOnly={!showCutout}
                  />
                ) : mainPhoto ? (
                  <Image
                    src={mainPhoto.localUrl}
                    alt={draft.name || 'Aperçu du produit'}
                    fill
                    sizes="(max-width: 640px) 100vw, 720px"
                    className="object-contain p-4"
                    unoptimized
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-white/60">
                    Ajoute une photo pour voir le rendu client
                  </div>
                )}
                {photos.length > 1 && (
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold">
                    {photos.length} photos
                  </span>
                )}
              </div>
              <div className="space-y-2 p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/60">{draft.category}</p>
                <p className="text-xl font-bold leading-tight">{draft.name || 'Nom du produit'}</p>
                <p className="text-2xl font-black text-brand-blue-500">
                  {Number.isFinite(draftPrice) && draftPrice > 0 ? formatFCFA(draftPrice) : 'Prix à indiquer'}
                </p>
                {draftSizes.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {draftSizes.map((size) => (
                      <span key={size} className="rounded-full border border-white/30 px-3 py-1 text-sm font-semibold">
                        {size}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-sm text-white/60">Stock : {draft.stock || '—'}</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="draft-name">Nom du produit</Label>
                <Input
                  id="draft-name"
                  value={draft.name}
                  onChange={(e) => { manualFieldsRef.current.add('name'); setDraft({ ...draft, name: e.target.value }); }}
                  className="min-h-12 text-base"
                />
              </div>
              <div>
                <Label>Catégorie</Label>
                <Select value={draft.category} onValueChange={(v) => { manualFieldsRef.current.add('category'); setDraft({ ...draft, category: v }); }}>
                  <SelectTrigger className="min-h-12"><SelectValue placeholder="Choisir une catégorie" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="draft-price">Prix (FCFA)</Label>
                <Input
                  id="draft-price"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={draft.price}
                  onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                  className="min-h-14 text-xl font-bold"
                  placeholder="5000"
                />
              </div>
              <div>
                <Label htmlFor="draft-stock">Stock</Label>
                <Input
                  id="draft-stock"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={draft.stock}
                  onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                  className="min-h-14 text-xl font-bold"
                  placeholder="50"
                />
              </div>
              <div>
                <Label>Tailles (touche pour cocher)</Label>
                <div className="flex flex-wrap gap-2">
                  {SIZE_CHIPS.map((size) => {
                    const active = draftSizes.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => toggleSizeChip(size)}
                        aria-pressed={active}
                        className={`min-h-12 min-w-14 rounded-full border-2 px-4 text-base font-bold transition-colors ${
                          active
                            ? 'border-brand-blue-600 bg-brand-blue-600 text-white'
                            : 'border-border bg-background text-foreground'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
                <Input
                  id="draft-sizes"
                  value={draft.sizes}
                  onChange={(e) => setDraft({ ...draft, sizes: e.target.value })}
                  placeholder="Ou écris : M, L, XL — ou pointures 40, 41, 42"
                  className="mt-2 min-h-12 text-base"
                />
              </div>
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="draft-description">Description (générée, modifiable)</Label>
                  <Button type="button" variant="ghost" size="sm" className="min-h-11 rounded-full" onClick={regenerateDescription}>
                    <RefreshCw className="mr-1 h-4 w-4" /> Régénérer
                  </Button>
                </div>
                <Textarea
                  id="draft-description"
                  rows={4}
                  value={draft.description}
                  onChange={(e) => { manualFieldsRef.current.add('description'); setDraft({ ...draft, description: e.target.value }); }}
                  className="text-base"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox checked={draft.featured} onCheckedChange={(v) => setDraft({ ...draft, featured: v === true })} />
                Meilleures ventes (accueil)
              </label>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox checked={draft.isBonPlan} onCheckedChange={(v) => setDraft({ ...draft, isBonPlan: v === true })} />
                Bons plans (accueil)
              </label>
            </div>

            {publishedSlug ? (
              <div className="space-y-3 rounded-2xl bg-brand-green-50 p-4 text-brand-green-900">
                <p className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5" /> Produit publié et visible sur le site.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button asChild variant="outline" size="lg" className="min-h-14 flex-1 rounded-full">
                    <Link href={`/products/${publishedSlug}`} target="_blank">Voir la fiche produit</Link>
                  </Button>
                  <Button
                    type="button"
                    onClick={addAnother}
                    size="lg"
                    className="min-h-14 flex-1 rounded-full bg-brand-blue-600 font-bold text-white hover:bg-brand-blue-500"
                  >
                    <Plus className="mr-2 h-5 w-5" /> Ajouter un autre produit
                  </Button>
                </div>
                <p className="text-sm">Prix, tailles et catégorie sont gardés pour enchaîner vite.</p>
              </div>
            ) : (
              <Button
                type="button"
                onClick={publish}
                disabled={isPublishing}
                size="lg"
                className="min-h-16 w-full rounded-full bg-brand-blue-600 text-lg font-bold text-white hover:bg-brand-blue-500"
              >
                {isPublishing ? (
                  <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Publication en cours…</>
                ) : (
                  'Publier le produit'
                )}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
