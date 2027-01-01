'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Heart, MessageCircle, Minus, Plus, Share2, ShoppingCart, ZoomIn } from 'lucide-react';
import type { CustomizationData, Product } from '@/types';
import { useCart, FREE_SHIPPING_THRESHOLD, SHIPPING_COST } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';
import ProductImage from '@/components/ProductImage';
import ProductZoom from '@/components/ProductZoom';
import { categoryMatches, dedupeSizeLabels, formatFCFA, getProductPricing, normalizeSizeLabel } from '@/lib/product-utils';

/**
 * Fiche produit mobile simple et statique (phase 2) :
 * - photo originale entière, fond plein, aucun détourage, aucun overlay,
 *   aucun élément fixe, aucune animation ;
 * - un seul prix (ancien prix barré seulement si promo réelle) ;
 * - taille en boutons, aucune présélection, choix obligatoire si tailles ;
 * - flocage 2 000 FCFA réservé à la catégorie Maillots ;
 * - informations livraison / retrait / Wave / retours courtes et honnêtes.
 */

const FLOCKING_COST = 2000;
const WHATSAPP_NUMBER = '221784513633'; // numéro public déjà affiché sur le site

export default function ProductInteraction({ product }: { product: Product }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { isFavorite, toggle } = useFavorites();

  const images = (product.imageUrls || []).filter(Boolean);
  const [mainImageUrl, setMainImageUrl] = useState(images[0] || '');
  const sizes = dedupeSizeLabels(product.sizes || []);
  const [selectedSize, setSelectedSize] = useState<string | undefined>(undefined);
  const [sizeError, setSizeError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const sizeGroupRef = useRef<HTMLDivElement>(null);

  const [flockingEnabled, setFlockingEnabled] = useState(false);
  const [flockingName, setFlockingName] = useState('');
  const [flockingNumber, setFlockingNumber] = useState('');
  const [flockingError, setFlockingError] = useState(false);

  const { isPromo, displayPrice, originalPrice, discountPercent } = getProductPricing(product);
  const outOfStock = !(product.stock > 0);
  // Flocage seulement pour la catégorie Maillots (jamais les t-shirts).
  const flockable = categoryMatches(product.category || '', 'Maillots');
  const flockingCost = flockable && flockingEnabled ? FLOCKING_COST : 0;
  const lineTotal = (displayPrice + flockingCost) * quantity;
  const favorite = isFavorite(product.id);
  const [shareMsg, setShareMsg] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  // Detourage AUTOMATIQUE (demande Lele) : aucun bouton client.
  // Cloudinary supprime l'arriere-plan, image prechargee en 600px
  // (variante cartes deja cachee), bascule une couche des qu'elle est
  // prete, originale en repli si le detourage echoue.
  useEffect(() => {
    try {
      const key = 'sonko-recently-viewed';
      const prev = JSON.parse(localStorage.getItem(key) || '[]') as string[];
      const next = [product.id, ...prev.filter((id) => id !== product.id)].slice(0, 8);
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }, [product.id]);
  const handleShare = async () => {
    const url = window.location.href;
    const title = product.name?.trim() || 'Sonko Shop';
    try {
      if (navigator.share) { await navigator.share({ title, text: `${title} — ${formatFCFA(displayPrice)} sur Sonko Shop`, url }); return; }
      await navigator.clipboard.writeText(url);
      setShareMsg('Lien copié !');
    } catch { setShareMsg(''); }
  };

  /** Valide taille + flocage, ajoute au panier. Retourne vrai si ajouté. */
  const tryAddToCart = (): boolean => {
    if (outOfStock) return false;
    if (sizes.length > 0 && !selectedSize) {
      setSizeError(true);
      setAdded(false);
      sizeGroupRef.current?.scrollIntoView({ block: 'center' });
      return false;
    }
    let customization: CustomizationData | null = null;
    if (flockable && flockingEnabled) {
      if (!flockingName.trim() || !flockingNumber.trim()) {
        setFlockingError(true);
        setAdded(false);
        return false;
      }
      customization = { name: flockingName.trim(), number: flockingNumber.trim() };
    }
    return addToCart(product, quantity, selectedSize, customization, flockingCost);
  };

  const handleAddToCart = () => {
    if (tryAddToCart()) setAdded(true);
  };

  const handleOrderNow = () => {
    if (tryAddToCart()) router.push('/checkout');
  };

  const stockAlertUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Bonjour Sonko Shop, je veux être prévenu quand « ${product.name?.trim()} » revient en stock.`,
  )}`;

  return (
    <div className="grid items-start gap-6 md:grid-cols-2 md:gap-10">
      {/* Photo detouree automatiquement, fond teinte pale */}
      <div>
        <button
          key={mainImageUrl}
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label="Zoomer la photo du produit"
          className="apple-product-photo product-photo-bg relative block aspect-square w-full overflow-hidden rounded-3xl border border-border"
        >
          <ProductImage
            src={mainImageUrl}
            alt={`${product.name?.trim() || 'Produit'} chez Sonko Shop à Dakar, Sénégal`}
            width={1000}
            cutoutWidth={600}
            priority
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-contain"
          />
          <span className="absolute bottom-3 right-3 flex min-h-11 items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-bold text-neutral-900 ring-1 ring-border">
            <ZoomIn className="h-5 w-5 text-brand-blue-600" aria-hidden /> Zoom
          </span>
        </button>
        {zoomOpen && images.length > 0 && (
          <ProductZoom
            images={images}
            initialIndex={Math.max(0, images.indexOf(mainImageUrl))}
            alt={`${product.name?.trim() || 'Produit'} chez Sonko Shop à Dakar, Sénégal`}
            onClose={() => setZoomOpen(false)}
          />
        )}
        {images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Photos du produit">
            {images.map((url, index) => (
              <button
                key={`${url}-${index}`}
                type="button"
                aria-label={`Photo ${index + 1}`}
                aria-pressed={mainImageUrl === url}
                onClick={() => setMainImageUrl(url)}
                className={`apple-thumb product-photo-bg relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 ${
                  mainImageUrl === url ? 'border-brand-green-600' : 'border-border'
                }`}
              >
                <ProductImage
                  src={url}
                  alt=""
                  width={600}
                  sizes="64px"
                  className="object-contain"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Détails et achat */}
      <div className="apple-product-rise apple-product-rise-1">
        {product.category?.trim() && (
          <p className="text-xs font-bold uppercase tracking-wider text-brand-blue-600">
            {product.category.trim()}
          </p>
        )}
        <h1 className="mt-1 break-words text-2xl font-black leading-tight tracking-tight text-neutral-950 sm:text-3xl">
          {product.name?.trim()}
        </h1>

        <p className={`mt-2 text-sm font-semibold ${outOfStock ? 'text-red-600' : 'text-brand-green-700'}`}>
          {outOfStock ? 'Rupture de stock' : 'En stock'}
        </p>

        {/* Un seul prix ; ancien prix seulement si la promo est réelle */}
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-black tracking-tight text-neutral-950">
            {formatFCFA(displayPrice)}
          </span>
          {isPromo && originalPrice !== null && (
            <>
              <span className="text-lg text-muted-foreground line-through">
                {formatFCFA(originalPrice)}
              </span>
              <span className="rounded-full bg-brand-blue-600 px-2.5 py-1 text-xs font-bold text-white">
                -{discountPercent}%
              </span>
            </>
          )}
        </p>

        {sizes.length > 0 && (
          <div ref={sizeGroupRef} className="mt-6">
            <p id="taille-label" className="text-base font-bold text-neutral-950">
              Taille <span className="font-semibold text-muted-foreground">(obligatoire)</span>
            </p>
            <div
              role="group"
              aria-labelledby="taille-label"
              className={`mt-2 flex flex-wrap gap-2 rounded-2xl ${sizeError ? 'outline outline-2 outline-offset-4 outline-red-600' : ''}`}
            >
              {sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={selectedSize === size}
                  disabled={outOfStock}
                  onClick={() => {
                    setSelectedSize(size);
                    setSizeError(false);
                    setAdded(false);
                  }}
                  className={`apple-pressable ${selectedSize === size ? 'apple-size-pop ' : ''}min-h-12 min-w-12 rounded-full border px-4 text-base font-bold disabled:cursor-not-allowed disabled:opacity-50 ${
                    selectedSize === size
                      ? 'border-brand-green-600 bg-brand-green-600 text-white'
                      : 'border-neutral-300 bg-white text-neutral-900'
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
            {sizeError && (
              <p role="alert" className="mt-2 text-sm font-semibold text-red-600">
                Choisis d&apos;abord une taille, puis touche à nouveau le bouton.
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <p id="quantite-label" className="text-base font-bold text-neutral-950">
            Quantité
          </p>
          <div className="flex items-center gap-2" role="group" aria-labelledby="quantite-label">
            <button
              type="button"
              aria-label="Diminuer la quantité"
              disabled={outOfStock || quantity <= 1}
              onClick={() => {
                setQuantity((q) => Math.max(1, q - 1));
                setAdded(false);
              }}
              className="apple-pressable flex h-12 w-12 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-5 w-5" aria-hidden />
            </button>
            <span key={quantity} aria-live="polite" className="apple-qty-pop w-10 text-center text-lg font-black text-neutral-950">
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Augmenter la quantité"
              disabled={outOfStock || quantity >= product.stock}
              onClick={() => {
                setQuantity((q) => Math.min(product.stock, q + 1));
                setAdded(false);
              }}
              className="apple-pressable flex h-12 w-12 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>

        {flockable && !outOfStock && (
          <div className="mt-6 rounded-3xl border border-border bg-white p-4">
            <p className="text-base font-bold text-neutral-950">Flocage du maillot</p>
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Flocage">
              <button
                type="button"
                aria-pressed={!flockingEnabled}
                onClick={() => {
                  setFlockingEnabled(false);
                  setFlockingError(false);
                  setAdded(false);
                }}
                className={`apple-pressable min-h-12 rounded-full border px-3 text-sm font-bold ${
                  !flockingEnabled
                    ? 'border-brand-green-600 bg-brand-green-600 text-white'
                    : 'border-neutral-300 bg-white text-neutral-900'
                }`}
              >
                Sans flocage
              </button>
              <button
                type="button"
                aria-pressed={flockingEnabled}
                onClick={() => {
                  setFlockingEnabled(true);
                  setAdded(false);
                }}
                className={`apple-pressable min-h-12 rounded-full border px-3 text-sm font-bold ${
                  flockingEnabled
                    ? 'border-brand-green-600 bg-brand-green-600 text-white'
                    : 'border-neutral-300 bg-white text-neutral-900'
                }`}
              >
                Avec flocage (+{formatFCFA(FLOCKING_COST)})
              </button>
            </div>
            {flockingEnabled && (
              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor="flocage-nom" className="text-sm font-semibold text-neutral-900">
                    Nom sur le maillot
                  </label>
                  <input
                    id="flocage-nom"
                    value={flockingName}
                    onChange={(e) => {
                      setFlockingName(e.target.value.toUpperCase().slice(0, 14));
                      setFlockingError(false);
                    }}
                    placeholder="Ex : GASSAMA"
                    maxLength={14}
                    className="mt-1 h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-base text-neutral-950"
                  />
                </div>
                <div>
                  <label htmlFor="flocage-numero" className="text-sm font-semibold text-neutral-900">
                    Numéro
                  </label>
                  <input
                    id="flocage-numero"
                    inputMode="numeric"
                    value={flockingNumber}
                    onChange={(e) => {
                      setFlockingNumber(e.target.value.replace(/\D/g, '').slice(0, 2));
                      setFlockingError(false);
                    }}
                    placeholder="Ex : 10"
                    className="mt-1 h-12 w-full rounded-2xl border border-neutral-300 bg-white px-4 text-base text-neutral-950"
                  />
                </div>
                {flockingError && (
                  <p role="alert" className="text-sm font-semibold text-red-600">
                    Écris le nom et le numéro du flocage, ou choisis « Sans flocage ».
                  </p>
                )}
                <div className="rounded-2xl bg-brand-green-50 px-4 py-4 text-center" aria-live="polite">
                  <svg
                    viewBox="0 0 200 170"
                    className="mx-auto w-36 max-w-full"
                    role="img"
                    aria-label={`Aperçu du flocage ${flockingName || 'nom'} numéro ${flockingNumber || ''}`}
                  >
                    <path
                      d="M70 18 L38 30 L18 68 L44 80 L44 152 L156 152 L156 80 L182 68 L162 30 L130 18 Q100 34 70 18 Z"
                      fill="#ffffff"
                      stroke="#256D07"
                      strokeWidth="3"
                      strokeLinejoin="round"
                    />
                    <defs>
                      <path id="flock-arc" d="M45 62 Q100 42 155 62" fill="none" />
                    </defs>
                    <text fontSize="17" fontWeight="800" letterSpacing="2" fill="#164573">
                      <textPath href="#flock-arc" startOffset="50%" textAnchor="middle">
                        {flockingName || 'TON NOM'}
                      </textPath>
                    </text>
                    <text x="100" y="132" textAnchor="middle" fontSize="64" fontWeight="900" fill="#164573">
                      {flockingNumber || '10'}
                    </text>
                  </svg>
                  <p className="mt-2 text-sm font-semibold text-neutral-900">
                    Ton flocage : {flockingName || 'TON NOM'} — {flockingNumber || '10'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ligne total seulement quand quantité ou flocage change le montant */}
        {!outOfStock && lineTotal !== displayPrice && (
          <p className="mt-5 text-base font-bold text-neutral-950">
            Total pour {quantity} article{quantity > 1 ? 's' : ''}
            {flockingCost > 0 ? ' avec flocage' : ''} : {formatFCFA(lineTotal)}
          </p>
        )}

        {outOfStock ? (
          <a
            href={stockAlertUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="apple-pressable mt-6 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-brand-green-600 px-5 text-base font-bold text-white"
          >
            <MessageCircle className="h-5 w-5" aria-hidden />
            Me prévenir sur WhatsApp quand ça revient
          </a>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleAddToCart}
              className="apple-pressable flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand-green-600 px-3 text-sm font-bold text-white sm:text-base"
            >
              <ShoppingCart className="h-5 w-5" aria-hidden />
              Ajouter au panier
            </button>
            <button
              type="button"
              onClick={handleOrderNow}
              className="apple-pressable flex min-h-14 w-full items-center justify-center rounded-2xl bg-brand-blue-600 px-3 text-sm font-bold text-white sm:text-base"
            >
              Commander maintenant
            </button>
          </div>
        )}

        {added && (
          <p
            role="status"
            className="apple-added-pop mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-brand-green-50 px-4 py-3 text-sm font-semibold text-brand-green-800"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="apple-check-pop h-6 w-6 shrink-0 text-brand-green-600" aria-hidden />
              Ajouté au panier{selectedSize ? ` (taille ${selectedSize})` : ''}.
            </span>
            <Link href="/cart" className="inline-flex min-h-11 items-center font-bold text-brand-blue-600 underline">
              Voir le panier
            </Link>
          </p>
        )}

        <button
          type="button"
          aria-pressed={favorite}
          onClick={() => toggle(product.id)}
          className="apple-pressable mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-5 text-base font-bold text-neutral-900"
        >
          <Heart
            className={`h-5 w-5 ${favorite ? 'apple-heart-pop fill-brand-blue-600 text-brand-blue-600' : 'text-neutral-700'}`}
            aria-hidden
          />
          {favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
        </button>

        <button type="button" onClick={handleShare} className="apple-pressable mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-5 text-base font-bold text-neutral-900">
          <Share2 className="h-5 w-5" aria-hidden /> Partager ce produit
        </button>
        {shareMsg && <p role="status" className="mt-2 text-center text-sm font-semibold text-brand-green-700">{shareMsg}</p>}

        <details open className="apple-accordion mt-8 border-t border-border pt-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-base font-black tracking-tight text-neutral-950">Description <span aria-hidden className="apple-chevron text-brand-blue-600">⌄</span></summary>
          <p className="whitespace-pre-line pb-3 text-base leading-relaxed text-neutral-700">
            {product.description?.trim() || `${product.name?.trim() || 'Ce produit'} est proposé par Sonko Shop${product.category?.trim() ? ` dans la catégorie ${product.category.trim()}` : ''}. La photo montre le modèle et la couleur vendus. Pour la matière exacte ou un détail de coupe, demande-nous sur WhatsApp avant de commander : on te répond sans inventer.`}
          </p>
        </details>

        {sizes.length > 0 && (
          <details className="apple-accordion mt-2 border-t border-border pt-2">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-base font-black tracking-tight text-neutral-950">Guide des tailles <span aria-hidden className="apple-chevron text-brand-blue-600">⌄</span></summary>
            <div className="space-y-2 pb-3 text-sm leading-relaxed text-neutral-700">
              <p>Tailles proposées pour ce produit : <strong className="text-neutral-950">{sizes.join(' · ')}</strong>.</p>
              {sizes.some((size) => /^\d+$/.test(size)) ? (
                <p>Les tailles en chiffres sont celles indiquées par le fournisseur pour ce modèle. Si tu hésites entre deux tailles, écris-nous sur WhatsApp avec ta taille habituelle : on te conseille avant l’envoi.</p>
              ) : (
                <p>Repère général : M correspond à une taille moyenne, L à une taille plus large, XL et 2XL aux grandes tailles. La coupe peut varier selon le modèle : si tu hésites entre deux tailles, écris-nous sur WhatsApp, on te conseille avant l’envoi.</p>
              )}
              <p>Choisis toujours ta taille sur cette fiche avant d’ajouter au panier.</p>
            </div>
          </details>
        )}

        <details className="apple-accordion mt-2 border-t border-border pt-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-base font-black tracking-tight text-neutral-950">Livraison, paiement et retours <span aria-hidden className="apple-chevron text-brand-blue-600">⌄</span></summary>
          <ul className="space-y-2.5 pb-3 text-sm leading-relaxed text-neutral-700">
            <li>
              <strong className="text-neutral-950">Livraison :</strong> {formatFCFA(SHIPPING_COST)},
              offerte dès {formatFCFA(FREE_SHIPPING_THRESHOLD)} d&apos;achat. Zones et moment de
              livraison confirmés avec toi sur WhatsApp avant l’envoi, selon ton adresse à
              Rufisque, Dakar et environs.
            </li>
            <li>
              <strong className="text-neutral-950">Retrait en boutique :</strong> gratuit, à
              choisir au moment de la commande.
            </li>
            <li>
              <strong className="text-neutral-950">Paiement :</strong> Wave si proposé à la
              commande, ou paiement à la livraison / au retrait.
            </li>
            <li>
              <strong className="text-neutral-950">Échange de taille et retours :</strong> 7 jours
              après réception, article non porté et propre, avec ses étiquettes si elles y étaient
              (articles floqués : seulement en cas de défaut ou d’erreur de la boutique). Écris-nous
              sur WhatsApp avec ton numéro de commande pour convenir de l’échange.{' '}
              <Link href="/politique-de-retour" className="font-bold text-brand-blue-600 underline">
                Voir la politique de retour
              </Link>
            </li>
            <li>
              <strong className="text-neutral-950">Une question ?</strong> WhatsApp{' '}
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-brand-blue-600 underline"
              >
                78 451 36 33
              </a>
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
}
