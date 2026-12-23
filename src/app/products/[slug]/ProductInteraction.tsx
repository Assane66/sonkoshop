
'use client';
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ShoppingCart, Minus, Plus, CheckCircle, X, ZoomIn } from 'lucide-react';
import type { Product, CustomizationData } from '@/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useCart } from '@/context/CartContext';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { isJerseyProduct } from '@/lib/product-utils';
import ProductImage from '@/components/ProductImage';

interface ProductInteractionProps {
  product: Product;
}

const CUSTOMIZATION_COST = 2000;

export default function ProductInteraction({ product }: ProductInteractionProps) {
  const { toast } = useToast();
  const { addToCart } = useCart();

  const [mainImageUrl, setMainImageUrl] = useState(product.imageUrls?.[0] || 'https://placehold.co/600x600.png');
  const [selectedSize, setSelectedSize] = useState<string | undefined>(product.sizes?.[0]);
  const [quantity, setQuantity] = useState(1);
  // Zoom fiche produit : survol desktop (origine suit la souris),
  // tap mobile = plein écran, double tap = zoom x2 déplaçable.
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState('50% 50%');

  // State for customization
  const [customizationEnabled, setCustomizationEnabled] = useState(false);
  const [customizationName, setCustomizationName] = useState('');
  const [customizationNumber, setCustomizationNumber] = useState('');

  const isPromo = product.promotionPrice && product.promotionPrice > 0 && product.promotionPrice < product.price;
  const basePrice = isPromo ? product.promotionPrice! : product.price;
  const originalPrice = isPromo ? product.price : null;

  // Flocage réservé aux maillots (jamais les t-shirts).
  const flockable = isJerseyProduct(product);
  const customizationCost = flockable && customizationEnabled ? CUSTOMIZATION_COST : 0;
  const totalCartPrice = (basePrice * quantity) + (customizationCost * quantity);

  const handleAddToCart = () => {
    if (product.stock === 0) {
      toast({ variant: "destructive", title: "Produit épuisé" });
      return;
    }
    if (product.sizes && product.sizes.length > 0 && !selectedSize) {
      toast({ variant: "destructive", title: "Veuillez sélectionner une taille" });
      return;
    }

    let customizationData: CustomizationData | undefined = undefined;
    if (flockable && customizationEnabled) {
      if (!customizationName || !customizationNumber) {
        toast({ variant: "destructive", title: "Champs de flocage requis", description: "Veuillez entrer un nom et un numéro pour la personnalisation." });
        return;
      }
      customizationData = {
        name: customizationName,
        number: customizationNumber,
      };
    }

    addToCart(product, quantity, selectedSize, customizationData, customizationCost > 0 ? CUSTOMIZATION_COST : 0);
    toast({ title: "Produit ajouté au panier!", action: <CheckCircle className="text-green-500" /> });
  };


  return (
    <div className="space-y-6">
      <Card className="group overflow-hidden rounded-[2rem] border-0 shadow-2xl">
        <div
          className="product-stage-dark scene-3d relative aspect-square w-full cursor-zoom-in overflow-hidden"
          role="button"
          tabIndex={0}
          aria-label="Agrandir la photo du produit"
          onClick={() => { setLightboxOpen(true); setLightboxZoom(false); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { setLightboxOpen(true); setLightboxZoom(false); } }}
          onMouseMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setZoomOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
          }}
        >
          <p aria-hidden className="text-outline pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap text-6xl font-black leading-none">SONKO</p>
          <div className="zoom-loop absolute inset-0">
            <div
              className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.55]"
              style={{ transformOrigin: zoomOrigin }}
            >
              <ProductImage src={mainImageUrl} alt={product.name} width={1000} priority sizes="(max-width: 768px) 100vw, 50vw" className="product-shadow object-contain p-2" />
            </div>
          </div>
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
            <ZoomIn className="h-3.5 w-3.5" /> Touche pour zoomer
          </span>
          {isPromo && <Badge className="absolute left-3 top-3 bg-red-600 px-3 py-1 text-base text-white" variant="destructive">PROMO</Badge>}
          {product.stock === 0 && <div className="absolute inset-0 flex items-center justify-center bg-black/60"><Badge variant="destructive" className="px-4 py-2 text-lg">ÉPUISÉ</Badge></div>}
        </div>
        {product.imageUrls && product.imageUrls.length > 1 && (
          <div className="bg-neutral-950 p-3">
            <div className="flex justify-center gap-2">
              {product.imageUrls.map((url, index) => (
                <button key={index} aria-label={`Photo ${index + 1}`} className={`product-stage-dark relative h-16 w-16 overflow-hidden rounded-2xl border-2 transition-all ${mainImageUrl === url ? 'border-red-500 scale-105' : 'border-white/15 hover:border-white/50'}`} onClick={() => setMainImageUrl(url)}>
                  <ProductImage src={url} alt={`Photo ${index + 1} de ${product.name}`} width={600} sizes="64px" className="object-contain p-1" loading="lazy" />
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>


      <Card className="glass-card rounded-[2rem]">
        <CardContent className="p-6 space-y-4">
          <div className="mb-4">
            {isPromo ? (
              <>
                <p className="text-xl lg:text-2xl text-muted-foreground line-through">{originalPrice?.toLocaleString('fr-FR')} FCFA</p>
                <p className="text-2xl lg:text-3xl font-semibold text-destructive">{basePrice.toLocaleString('fr-FR')} FCFA <Badge variant="destructive" className="ml-2 text-sm">PROMO</Badge></p>
              </>
            ) : (
              <p className="text-2xl lg:text-3xl font-semibold text-primary">{basePrice.toLocaleString('fr-FR')} FCFA</p>
            )}
          </div>

          {product.sizes && product.sizes.length > 0 && (
            <div className="grid grid-cols-3 items-center gap-4">
              <Label htmlFor="size" className="text-base font-medium">Taille:</Label>
              <Select value={selectedSize} onValueChange={setSelectedSize} disabled={product.stock === 0}>
                <SelectTrigger id="size" className="col-span-2 text-base"><SelectValue placeholder="Choisir une taille" /></SelectTrigger>
                <SelectContent>{product.sizes.map(size => <SelectItem key={size} value={size} className="text-base">{size}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-3 items-center gap-4">
            <Label htmlFor="quantity" className="text-base font-medium">Quantité:</Label>
            <div className="flex items-center space-x-1 col-span-2">
              <Button variant="outline" size="icon" onClick={() => setQuantity(q => Math.max(1, q - 1))} disabled={quantity <= 1 || product.stock === 0}><Minus className="h-4 w-4" /></Button>
              <Input id="quantity" type="number" value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(product.stock, parseInt(e.target.value) || 1)))} className="w-16 text-center text-base h-9" min="1" max={product.stock} disabled={product.stock === 0} />
              <Button variant="outline" size="icon" onClick={() => setQuantity(q => Math.min(product.stock, q + 1))} disabled={quantity >= product.stock || product.stock === 0}><Plus className="h-4 w-4" /></Button>
            </div>
          </div>

          {/* --- Customization Section (maillots uniquement) --- */}
          {flockable && (
            <div className="space-y-4 pt-4 border-t">
              <h3 className="text-lg font-semibold">Flocage</h3>
              <RadioGroup value={customizationEnabled ? "avec" : "sans"} onValueChange={(value) => setCustomizationEnabled(value === "avec")}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sans" id="sans-flocage" />
                  <Label htmlFor="sans-flocage">Sans flocage</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="avec" id="avec-flocage" />
                  <Label htmlFor="avec-flocage">Avec flocage (+{CUSTOMIZATION_COST.toLocaleString('fr-FR')} FCFA)</Label>
                </div>
              </RadioGroup>

              {customizationEnabled && (
                <div className="p-4 bg-muted/50 rounded-lg space-y-4 animate-accordion-down">
                  <div>
                    <Label htmlFor="flocage-nom">Nom (haut du maillot)</Label>
                    <Input id="flocage-nom" value={customizationName} onChange={(e) => setCustomizationName(e.target.value.toUpperCase().slice(0, 14))} placeholder="Ex: GASSAMA" maxLength={14} required />
                  </div>
                  <div>
                    <Label htmlFor="flocage-numero">Numéro (centre)</Label>
                    <Input id="flocage-numero" type="number" min="0" max="99" value={customizationNumber} onChange={(e) => setCustomizationNumber(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="Ex: 10" required />
                  </div>
                  {/* Aperçu propre du flocage : dos de maillot stylisé, sans collage photo. */}
                  <div className="rounded-xl bg-neutral-950 px-4 py-5 text-center" aria-live="polite">
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.25em] text-white/60">Aperçu de ton flocage</p>
                    <svg viewBox="0 0 200 170" className="mx-auto w-40 max-w-full" role="img" aria-label={`Flocage ${customizationName || 'nom'} numéro ${customizationNumber || ''}`}>
                      <path d="M70 18 L38 30 L18 68 L44 80 L44 152 L156 152 L156 80 L182 68 L162 30 L130 18 Q100 34 70 18 Z" fill="#f8fafc" stroke="#14532d" strokeWidth="3" strokeLinejoin="round" />
                      <path d="M44 80 L44 152 L156 152 L156 80" fill="none" stroke="#14532d" strokeWidth="1.5" opacity="0.35" />
                      <defs><path id="flock-arc" d="M45 62 Q100 42 155 62" fill="none" /></defs>
                      <text className="flock-text" fontSize="17" fontWeight="800" letterSpacing="2">
                        <textPath href="#flock-arc" startOffset="50%" textAnchor="middle">{customizationName || 'TON NOM'}</textPath>
                      </text>
                      <text x="100" y="132" textAnchor="middle" className="flock-text" fontSize="64" fontWeight="900">{customizationNumber || '10'}</text>
                    </svg>
                    <p className="mt-3 text-sm font-semibold text-white">
                      Ton flocage : {(customizationName || 'TON NOM')} — {customizationNumber || '10'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <Separator />

          <div className='text-2xl font-bold mt-4'>Total: {totalCartPrice.toLocaleString('fr-FR')} FCFA</div>

          <Button size="lg" className="mt-8 h-14 w-full rounded-full bg-red-600 text-lg font-bold text-white shadow-lg shadow-red-600/25 transition-transform hover:bg-red-500 active:scale-[0.98]" onClick={handleAddToCart} disabled={product.stock === 0}><ShoppingCart className="mr-2 h-5 w-5" />Ajouter au Panier</Button>
        </CardContent>
      </Card>

      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[90] flex h-[100dvh] items-center justify-center overflow-hidden bg-black/95 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo agrandie : ${product.name}`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            aria-label="Fermer"
            className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-2.5 text-white transition-colors hover:bg-white/25"
            onClick={(e) => { e.stopPropagation(); setLightboxOpen(false); }}
          >
            <X className="h-6 w-6" />
          </button>
          <div
            className={`relative h-[100dvh] w-full max-w-4xl ${lightboxZoom ? 'cursor-zoom-out overflow-auto' : 'cursor-zoom-in overflow-hidden'}`}
            onClick={(e) => { e.stopPropagation(); setLightboxZoom((z) => !z); }}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            {/* Non zoomé : produit entier visible, object-contain dans 100dvh.
                Zoomé : zone 200% déplaçable au doigt/souris (pan par scroll). */}
            <div className={`relative ${lightboxZoom ? 'h-[200dvh] w-[200%]' : 'h-full w-full'}`}>
              <ProductImage src={mainImageUrl} alt={product.name} width={1000} sizes="100vw" className="product-shadow object-contain p-4" />
            </div>
          </div>
          <p className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-white">
            {lightboxZoom ? 'Touche pour revenir' : 'Touche la photo pour zoomer'}
          </p>
        </div>
      )}
    </div>
  );
}
