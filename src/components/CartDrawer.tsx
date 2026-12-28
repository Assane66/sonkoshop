'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import ProductImage from '@/components/ProductImage';
import DeliveryEstimate from '@/components/DeliveryEstimate';
import FreeShippingBar from '@/components/FreeShippingBar';
import { useCart, type CartItem } from '@/context/CartContext';
import { OPEN_CART_DRAWER_EVENT } from '@/lib/fly-to-cart';

// Panier sur le côté : glisse depuis la droite après chaque ajout.
// Sur petit téléphone il prend presque tout l'écran, lisible au pouce.
export default function CartDrawer() {
  const [open, setOpen] = useState(false);
  const {
    cartItems,
    updateQuantity,
    removeFromCart,
    getCartSubtotal,
    getShippingCost,
    getCartTotalItems,
  } = useCart();

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_CART_DRAWER_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CART_DRAWER_EVENT, onOpen);
  }, []);

  const subtotal = getCartSubtotal();
  const shippingCost = getShippingCost(subtotal);
  const grandTotal = subtotal + shippingCost;
  const totalItems = getCartTotalItems();

  const lineKey = (item: CartItem, index: number) =>
    `${item.id}-${item.selectedSize || 'default'}-${JSON.stringify(item.customization)}-${index}`;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="right"
        className="flex w-full max-w-none flex-col gap-0 p-0 sm:max-w-md [&>button]:right-4 [&>button]:top-4 [&>button]:flex [&>button]:h-11 [&>button]:w-11 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:bg-neutral-950/5 [&>button]:opacity-100"
      >
        <SheetHeader className="border-b border-neutral-950/10 px-5 py-4 text-left">
          <SheetTitle className="flex items-center gap-2 text-xl font-black tracking-tight">
            <ShoppingBag className="h-5 w-5 text-brand-blue-600" />
            Mon panier
            {totalItems > 0 && (
              <span className="rounded-full bg-brand-green-600 px-2.5 py-0.5 text-xs font-black text-white">
                {totalItems} article{totalItems > 1 ? 's' : ''}
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        {cartItems.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="text-lg font-black">Votre panier est vide</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ajoutez un ensemble ou un maillot, il apparaîtra ici.
            </p>
            <Button
              asChild
              className="mt-5 h-12 rounded-full bg-brand-blue-600 px-7 font-bold text-white hover:bg-brand-blue-500"
              onClick={() => setOpen(false)}
            >
              <Link href="/products">Voir la boutique</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              <ul className="space-y-4">
                {cartItems.map((item, index) => (
                  <li key={lineKey(item, index)} className="flex gap-3">
                    <div className="product-stage relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl">
                      <ProductImage
                        src={item.imageUrls?.[0] || 'https://placehold.co/100x100.png'}
                        alt={item.name}
                        width={600}
                        sizes="80px"
                        className="product-shadow object-contain p-1.5"
                        loading="lazy"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-bold leading-snug">{item.name}</p>
                      {item.selectedSize && (
                        <p className="text-xs text-muted-foreground">Taille : {item.selectedSize}</p>
                      )}
                      {item.customization && (
                        <p className="text-xs font-semibold text-brand-blue-600">
                          Flocage {item.customization.name} — {item.customization.number}
                        </p>
                      )}
                      <p className="mt-1 text-base font-black text-brand-green-700">
                        {((item.priceInCart + (item.customizationCost || 0)) * item.quantity).toLocaleString('fr-FR')} FCFA
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Diminuer la quantité de ${item.name}`}
                          disabled={item.quantity <= 1}
                          onClick={() => updateQuantity(item.id, item.quantity - 1, item.selectedSize, item.customization)}
                          className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-brand-blue-600 ring-2 ring-brand-blue-600/30 transition active:scale-95 disabled:opacity-40"
                        >
                          <Minus className="h-5 w-5" strokeWidth={3} />
                        </button>
                        <span className="min-w-8 text-center text-lg font-black text-brand-green-700">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Augmenter la quantité de ${item.name}`}
                          disabled={item.quantity >= item.stock}
                          onClick={() => updateQuantity(item.id, item.quantity + 1, item.selectedSize, item.customization)}
                          className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-green-600 text-white transition active:scale-95 disabled:opacity-40"
                        >
                          <Plus className="h-5 w-5" strokeWidth={3} />
                        </button>
                        <button
                          type="button"
                          aria-label={`Retirer ${item.name} du panier`}
                          onClick={() => removeFromCart(item.id, item.selectedSize, item.customization)}
                          className="ml-auto flex h-11 w-11 items-center justify-center rounded-full text-red-600 transition hover:bg-red-50 active:scale-95"
                        >
                          <Trash2 className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-neutral-950/10 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-muted-foreground">Sous-total</span>
                  <span className="font-bold">{subtotal.toLocaleString('fr-FR')} FCFA</span>
                </div>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-muted-foreground">Livraison</span>
                  <span className={shippingCost === 0 ? 'font-black text-brand-green-700' : 'font-bold'}>
                    {shippingCost === 0 ? 'Offerte' : `${shippingCost.toLocaleString('fr-FR')} FCFA`}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-neutral-950/10 pt-2">
                  <span className="font-black">Total à payer</span>
                  <span className="text-2xl font-black tracking-tight text-brand-blue-600">
                    {grandTotal.toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Retrait en boutique gratuit : tu pourras le choisir à la commande.</p>
              </div>
              <FreeShippingBar subtotal={subtotal} className="mt-3" />
              <DeliveryEstimate className="mt-3" />
              <Button
                asChild
                className="mt-4 h-14 w-full rounded-full bg-brand-blue-600 text-lg font-bold text-white hover:bg-brand-blue-500"
                onClick={() => setOpen(false)}
              >
                <Link href="/checkout">Commander</Link>
              </Button>
              <Button
                variant="outline"
                className="mt-2.5 h-12 w-full rounded-full border-brand-green-600/40 font-bold text-brand-green-700 hover:bg-brand-green-600/5"
                onClick={() => setOpen(false)}
              >
                Continuer mes achats
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
