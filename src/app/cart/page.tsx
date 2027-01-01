'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import {
  useCart,
  FREE_SHIPPING_THRESHOLD,
  type CartItem,
} from '@/context/CartContext';
import ProductImage from '@/components/ProductImage';
import { formatFCFA, productHref } from '@/lib/product-utils';

/**
 * Panier (phase 2) : page simple et statique, persistant en local
 * (CartContext), taille et flocage portés sur chaque ligne.
 * Livraison offerte dès 50 000 FCFA, sinon frais existants (1 000 FCFA) ;
 * retrait en boutique gratuit. Le choix se confirme à la commande.
 */

type DeliveryChoice = 'livraison' | 'retrait';
const CHOICE_KEY = 'sonko-livraison-choix';

export default function CartPage() {
  const {
    cartItems,
    cartReady,
    removeFromCart,
    updateQuantity,
    clearCart,
    getCartSubtotal,
    getShippingCost,
    getCartTotalItems,
  } = useCart();
  const [choice, setChoice] = useState<DeliveryChoice>('livraison');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(CHOICE_KEY) === 'retrait') setChoice('retrait');
    } catch {
      // Choix non relu : livraison par défaut.
    }
  }, []);

  const choose = (next: DeliveryChoice) => {
    setChoice(next);
    try {
      localStorage.setItem(CHOICE_KEY, next);
    } catch {
      // Sans stockage, le choix vaut pour cette visite.
    }
  };

  const subtotal = getCartSubtotal();
  const deliveryCost = choice === 'retrait' ? 0 : getShippingCost(subtotal);
  const total = subtotal + deliveryCost;
  const missingForFreeDelivery = FREE_SHIPPING_THRESHOLD - subtotal;

  if (!cartReady) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-black tracking-tight text-neutral-950">Ton panier</h1>
        <p className="mt-3 text-neutral-600">Chargement du panier…</p>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-black tracking-tight text-neutral-950">Ton panier</h1>
        <div className="mt-5 rounded-3xl border border-border bg-white p-6 text-center sm:p-10">
          <ShoppingCart className="mx-auto h-12 w-12 text-brand-blue-600" aria-hidden />
          <p className="mt-4 text-lg font-bold text-neutral-950">Ton panier est vide</p>
          <p className="mt-1 text-neutral-600">
            Parcours la boutique et ajoute les articles qui te plaisent.
          </p>
          <Link
            href="/products"
            className="apple-pressable mt-6 inline-flex min-h-12 items-center rounded-full bg-brand-green-600 px-6 text-base font-bold text-white"
          >
            Voir les produits
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
          Ton panier{' '}
          <span className="text-base font-semibold text-muted-foreground">
            ({getCartTotalItems()} article{getCartTotalItems() > 1 ? 's' : ''})
          </span>
        </h1>
        {confirmClear ? (
          <span className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-neutral-900">Tout vider ?</span>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setConfirmClear(false);
              }}
              className="min-h-11 rounded-full bg-red-600 px-4 font-bold text-white"
            >
              Oui, vider
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-11 rounded-full border border-neutral-300 bg-white px-4 font-bold text-neutral-900"
            >
              Annuler
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-11 rounded-full px-3 text-sm font-bold text-red-600"
          >
            Vider le panier
          </button>
        )}
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-3">
        <ul className="space-y-3 lg:col-span-2">
          {cartItems.map((item, index) => (
            <CartLine
              key={`${item.id}-${item.selectedSize || 'sans-taille'}-${JSON.stringify(item.customization)}-${index}`}
              item={item}
              onQuantity={(next) => updateQuantity(item.id, next, item.selectedSize, item.customization)}
              onRemove={() => removeFromCart(item.id, item.selectedSize, item.customization)}
            />
          ))}
        </ul>

        <section
          aria-label="Résumé du panier"
          className="rounded-[1.75rem] border border-border bg-neutral-50 p-5"
        >
          <h2 className="text-lg font-black tracking-tight text-neutral-950">Résumé</h2>

          <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Livraison ou retrait">
            <button
              type="button"
              aria-pressed={choice === 'livraison'}
              onClick={() => choose('livraison')}
              className={`apple-pressable min-h-12 rounded-full border px-3 text-sm font-bold ${
                choice === 'livraison'
                  ? 'border-brand-green-600 bg-brand-green-600 text-white'
                  : 'border-neutral-300 bg-white text-neutral-900'
              }`}
            >
              Livraison
            </button>
            <button
              type="button"
              aria-pressed={choice === 'retrait'}
              onClick={() => choose('retrait')}
              className={`apple-pressable min-h-12 rounded-full border px-3 text-sm font-bold ${
                choice === 'retrait'
                  ? 'border-brand-green-600 bg-brand-green-600 text-white'
                  : 'border-neutral-300 bg-white text-neutral-900'
              }`}
            >
              Retrait en boutique
            </button>
          </div>

          <dl className="mt-5 space-y-3 text-base">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-neutral-700">Sous-total</dt>
              <dd className="font-bold text-neutral-950">{formatFCFA(subtotal)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-neutral-700">
                {choice === 'retrait' ? 'Retrait en boutique' : 'Livraison'}
              </dt>
              <dd className={`font-bold ${deliveryCost === 0 ? 'text-brand-green-700' : 'text-neutral-950'}`}>
                {deliveryCost === 0
                  ? choice === 'retrait'
                    ? 'Gratuit'
                    : 'Offerte'
                  : formatFCFA(deliveryCost)}
              </dd>
            </div>
            {choice === 'livraison' && missingForFreeDelivery > 0 && (
              <p className="rounded-2xl bg-brand-blue-50 px-3 py-2 text-sm font-semibold text-brand-blue-700">
                Plus que {formatFCFA(missingForFreeDelivery)} d&apos;achat pour la livraison offerte
                (dès {formatFCFA(FREE_SHIPPING_THRESHOLD)}).
              </p>
            )}
            <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
              <dt className="font-black text-neutral-950">Total</dt>
              <dd className="text-2xl font-black tracking-tight text-neutral-950">
                {formatFCFA(total)}
              </dd>
            </div>
          </dl>

          <Link
            href="/checkout"
            className="apple-pressable mt-5 flex min-h-14 w-full items-center justify-center rounded-full bg-brand-green-600 px-5 text-base font-bold text-white"
          >
            Commander
          </Link>
          <Link
            href="/products"
            className="apple-pressable mt-3 flex min-h-12 w-full items-center justify-center rounded-full border border-neutral-300 bg-white px-5 text-base font-bold text-neutral-900"
          >
            Continuer mes achats
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-neutral-600">
            Le choix livraison ou retrait, et le paiement (Wave si proposé, ou à la
            livraison / au retrait), se confirment à l&apos;étape suivante.
          </p>
        </section>
      </div>
    </div>
  );
}

function CartLine({
  item,
  onQuantity,
  onRemove,
}: {
  item: CartItem;
  onQuantity: (next: number) => void;
  onRemove: () => void;
}) {
  const unitPrice = item.priceInCart + (item.customizationCost || 0);
  const lineTotal = unitPrice * item.quantity;
  return (
    <li className="rounded-3xl border border-border bg-white p-3 sm:p-4">
      <div className="flex gap-3 sm:gap-4">
        <Link
          href={productHref(item)}
          aria-label={`Voir ${item.name?.trim() || 'ce produit'}`}
          className="relative block h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-neutral-50"
        >
          <ProductImage
            src={item.imageUrls?.[0] || ''}
            alt={item.name?.trim() || 'Produit Sonko Shop'}
            width={600}
            sizes="96px"
            className="object-contain"
            loading="lazy"
            originalOnly
          />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={productHref(item)} className="block">
            <span className="block break-words text-base font-bold leading-snug text-neutral-950">
              {item.name?.trim()}
            </span>
          </Link>
          {item.selectedSize && (
            <p className="mt-1 text-sm text-neutral-600">
              Taille : <strong className="text-neutral-900">{item.selectedSize}</strong>
            </p>
          )}
          {item.customization && (
            <p className="mt-1 text-sm text-neutral-600">
              Flocage : <strong className="text-neutral-900">{item.customization.name}</strong> —{' '}
              <strong className="text-neutral-900">{item.customization.number}</strong> (+
              {formatFCFA(item.customizationCost || 0)} par article)
            </p>
          )}
          <p className="mt-1 text-sm text-neutral-600">
            Prix unitaire : <strong className="text-neutral-900">{formatFCFA(unitPrice)}</strong>
          </p>
          {!(item.stock > 0) && (
            <p className="mt-1 text-sm font-semibold text-red-600">
              Ce produit semble épuisé : la boutique confirmera la disponibilité à la commande.
            </p>
          )}
          <p className="mt-2 text-lg font-black tracking-tight text-neutral-950">
            {formatFCFA(lineTotal)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
        <div className="flex items-center gap-1 rounded-full bg-neutral-50 p-1 ring-1 ring-border" role="group" aria-label={`Quantité de ${item.name?.trim()}`}>
          <button
            type="button"
            aria-label="Diminuer la quantité"
            disabled={item.quantity <= 1}
            onClick={() => onQuantity(item.quantity - 1)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-5 w-5" aria-hidden />
          </button>
          <span aria-live="polite" className="w-8 text-center text-base font-black text-neutral-950">
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label="Augmenter la quantité"
            disabled={item.stock > 0 && item.quantity >= item.stock}
            onClick={() => onQuantity(item.quantity + 1)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-red-600"
        >
          <Trash2 className="h-5 w-5" aria-hidden />
          Retirer
        </button>
      </div>
    </li>
  );
}
