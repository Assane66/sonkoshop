'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { addDoc, collection, onSnapshot, orderBy, query, serverTimestamp } from 'firebase/firestore';
import {
  Camera, CheckCircle2, Loader2, Mic, MicOff, Sparkles, Trash2, Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { uploadProductImages } from '@/lib/cloudinary';
import { ASSISTANT_CATEGORIES, parseProductDescription } from '@/lib/product-assistant';
import { formatFCFA, generateSlug } from '@/lib/product-utils';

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

const EMPTY_DRAFT: Draft = {
  name: '', category: 'Maillots', description: '', price: '', stock: '',
  sizes: '', featured: false, isBonPlan: false,
};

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
  const [photos, setPhotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [dictation, setDictation] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [missing, setMissing] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([...ASSISTANT_CATEGORIES]);
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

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

  const handlePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    setPhotos((prev) => [...prev, ...files]);
    setPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
    setPublishedSlug(null);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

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
        network: 'La reconnaissance vocale a besoin d\'internet. Vérifie ta connexion.',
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
        description: 'Dicte ou écris le produit, par exemple : « Maillot Sénégal blanc 2026, 8 000 francs, stock 20, tailles M, L, XL ».',
      });
      return;
    }
    const parsed = parseProductDescription(dictation);
    setDraft({
      name: parsed.name,
      category: parsed.category,
      description: parsed.description,
      price: parsed.price !== null ? String(parsed.price) : '',
      stock: parsed.stock !== null ? String(parsed.stock) : '',
      sizes: parsed.sizes.join(', '),
      featured: false,
      isBonPlan: false,
    });
    setMissing(parsed.missing);
    setPublishedSlug(null);
    toast({
      title: 'Aperçu prêt',
      description: parsed.missing.length > 0
        ? `Vérifie l'aperçu et complète : ${parsed.missing.join(', ')}.`
        : "Vérifie l'aperçu, corrige si besoin, puis touche Publier.",
    });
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
      toast({ variant: 'destructive', title: 'Prix manquant', description: 'Indique le prix en FCFA, par exemple 8000.' });
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      toast({ variant: 'destructive', title: 'Stock manquant', description: 'Indique combien il en reste (0 si rupture).' });
      return;
    }
    if (!draft.category) {
      toast({ variant: 'destructive', title: 'Catégorie manquante', description: 'Choisis une catégorie.' });
      return;
    }

    setIsPublishing(true);
    try {
      const imageUrls = await uploadProductImages(photos);
      const slug = generateSlug(name);
      await addDoc(collection(db, 'products'), {
        name,
        slug,
        description: draft.description.trim() || `${name} — disponible chez Sonko Shop.`,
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

  const resetAll = () => {
    setPhotos([]);
    setPreviews([]);
    setDictation('');
    setDraft(null);
    setMissing([]);
    setPublishedSlug(null);
  };

  const draftPrice = draft ? Number(draft.price) : NaN;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Sparkles className="h-6 w-6 text-red-600" /> Assistant produits
        </h1>
        <p className="mt-1 text-muted-foreground">
          Photo + voix = produit prêt à publier. Exemple : « Maillot Sénégal blanc 2026,
          8 000 francs, stock 20, tailles M, L, XL ». Tu vérifies toujours l&apos;aperçu
          avant publication.
        </p>
        <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Analyse locale en français, sans clé IA pour le moment : la photo n&apos;est pas
          encore analysée automatiquement. Le branchement Gemini (photo + voix) viendra
          ensuite, avec une clé serveur dans Vercel.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>1. Photo du produit</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Label
            htmlFor="assistant-photo"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border p-8 text-center transition-colors hover:border-red-500"
          >
            <Camera className="h-10 w-10 text-muted-foreground" />
            <span className="font-semibold">Ajouter une photo</span>
            <span className="text-sm text-muted-foreground">1re photo = devant du produit, 2e photo = derrière. Le mannequin d&apos;essayage portera le devant de face et le derrière de dos ; avec une seule photo, seule la face sera montrée.</span>
          </Label>
          <Input id="assistant-photo" type="file" accept="image/*" multiple className="hidden" onChange={handlePhotos} />
          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {previews.map((src, i) => (
                <div key={src} className="group relative aspect-square overflow-hidden rounded-2xl border">
                  <Image src={src} alt={`Photo ${i + 1}`} fill sizes="160px" className="object-cover" unoptimized />
                  <Button
                    type="button" variant="destructive" size="icon"
                    className="absolute right-1 top-1 h-7 w-7 rounded-full"
                    onClick={() => removePhoto(i)}
                    aria-label="Retirer cette photo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>2. Décris le produit à la voix ou par écrit</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={dictation}
            onChange={(e) => setDictation(e.target.value)}
            rows={3}
            placeholder="Ex. : Crampon Nike jaune et noir, quinze mille francs, pointures 40 à 44, il en reste 12"
          />
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant={isListening ? 'destructive' : 'outline'}
              onClick={toggleVoice}
              className="rounded-full"
            >
              {isListening ? <MicOff className="mr-2 h-5 w-5" /> : <Mic className="mr-2 h-5 w-5" />}
              {isListening ? 'Arrêter le micro' : 'Dicter avec le micro'}
            </Button>
            <Button type="button" onClick={analyze} className="rounded-full bg-red-600 font-bold text-white hover:bg-red-500">
              <Wand2 className="mr-2 h-5 w-5" /> Préparer l&apos;aperçu
            </Button>
          </div>
          {isListening && <p className="animate-pulse text-sm font-medium text-red-600">Je t&apos;écoute… parle maintenant.</p>}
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
            {missing.length > 0 && (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                À compléter avant publication : <strong>{missing.join(', ')}</strong>.
              </p>
            )}

            <div className="flex gap-4 rounded-2xl border p-4">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl bg-secondary">
                {previews[0] ? (
                  <Image src={previews[0]} alt="Aperçu du produit" fill sizes="112px" className="object-cover" unoptimized />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Sans photo</div>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{draft.category}</p>
                <p className="truncate text-lg font-bold">{draft.name || 'Nom du produit'}</p>
                <p className="text-xl font-black">{Number.isFinite(draftPrice) && draftPrice > 0 ? formatFCFA(draftPrice) : 'Prix à indiquer'}</p>
                <p className="text-sm text-muted-foreground">
                  Stock : {draft.stock || '—'}{draft.sizes ? ` · Tailles : ${draft.sizes}` : ''}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="draft-name">Nom du produit</Label>
                <Input id="draft-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </div>
              <div>
                <Label>Catégorie</Label>
                <Select value={draft.category} onValueChange={(v) => setDraft({ ...draft, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Choisir une catégorie" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="draft-price">Prix (FCFA)</Label>
                <Input id="draft-price" type="number" min={0} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="draft-stock">Stock</Label>
                <Input id="draft-stock" type="number" min={0} value={draft.stock} onChange={(e) => setDraft({ ...draft, stock: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="draft-sizes">Tailles (séparées par des virgules)</Label>
                <Input id="draft-sizes" value={draft.sizes} onChange={(e) => setDraft({ ...draft, sizes: e.target.value })} placeholder="M, L, XL ou 40, 41, 42" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="draft-description">Description</Label>
                <Textarea id="draft-description" rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
              </div>
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox checked={draft.featured} onCheckedChange={(v) => setDraft({ ...draft, featured: v === true })} />
                Meilleures ventes (accueil)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <Checkbox checked={draft.isBonPlan} onCheckedChange={(v) => setDraft({ ...draft, isBonPlan: v === true })} />
                Bons plans (accueil)
              </label>
            </div>

            {publishedSlug ? (
              <div className="space-y-3 rounded-2xl bg-green-50 p-4 text-green-900">
                <p className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-5 w-5" /> Produit publié et visible sur le site.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button asChild variant="outline" className="rounded-full">
                    <Link href={`/products/${publishedSlug}`} target="_blank">Voir la fiche produit</Link>
                  </Button>
                  <Button type="button" onClick={resetAll} className="rounded-full">Ajouter un autre produit</Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                onClick={publish}
                disabled={isPublishing}
                size="lg"
                className="w-full rounded-full bg-red-600 font-bold text-white hover:bg-red-500"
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
