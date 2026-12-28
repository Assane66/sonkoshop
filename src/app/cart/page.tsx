
'use client';

import { useCart, type CartItem } from '@/context/CartContext';
import { Button } from '@/components/ui/button';
import ProductImage from '@/components/ProductImage';
import { Trash2, Plus, Minus, ShoppingCart, XCircle, CreditCard, Edit, Tag } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input'; 
import { Badge } from '@/components/ui/badge';
import DeliveryEstimate from '@/components/DeliveryEstimate';
import FreeShippingBar from '@/components/FreeShippingBar';

export default function CartPage() {
  const { 
    cartItems, 
    removeFromCart, 
    updateQuantity, 
    getCartSubtotal, 
    clearCart,
    getShippingCost,
    getCartGrandTotal,
    getCartTotalItems,
  } = useCart();
  const { toast } = useToast();

  const handleRemoveItem = (item: CartItem) => {
    removeFromCart(item.id, item.selectedSize, item.customization);
    toast({ title: "Produit retiré", description: "Le produit a été retiré de votre panier." });
  };

  const handleUpdateQuantity = (item: CartItem, newQuantity: number) => {
    const quantityVal = Number(newQuantity);
    if (isNaN(quantityVal) || quantityVal < 1) {
      if (quantityVal < 1) {
        handleRemoveItem(item);
        return;
      }
      updateQuantity(item.id, 1, item.selectedSize, item.customization);

    } else if (quantityVal > item.stock) {
      updateQuantity(item.id, item.stock, item.selectedSize, item.customization);
      toast({ variant: "destructive", title: "Stock insuffisant", description: `Seulement ${item.stock} unités disponibles.`});
    }
    else {
      updateQuantity(item.id, quantityVal, item.selectedSize, item.customization);
    }
  };
  
  const subtotal = getCartSubtotal();
  const shippingCost = getShippingCost(subtotal);
  const grandTotal = getCartGrandTotal();

  if (cartItems.length === 0) {
    return (
      <div className="page-immersive container mx-auto px-4 py-12 sm:py-16">
        <div className="glass-card mx-auto max-w-lg p-8 text-center sm:p-12">
          <div className="relative mx-auto mb-6 w-fit">
            <span aria-hidden className="absolute -left-6 -top-4 h-16 w-16 rounded-full bg-brand-blue-500/25 blur-2xl" />
            <span aria-hidden className="absolute -bottom-4 -right-6 h-16 w-16 rounded-full bg-brand-green-500/25 blur-2xl" />
            <span className="relative flex h-24 w-24 items-center justify-center rounded-full bg-neutral-950 text-white ring-8 ring-neutral-950/10">
              <ShoppingCart className="h-11 w-11" />
            </span>
          </div>
          <h1 className="mb-3 text-3xl font-black tracking-tight sm:text-4xl">Votre panier est vide</h1>
          <p className="mb-8 text-muted-foreground">
            Parcourez nos produits et ajoutez vos articles préférés.
          </p>
          <Button asChild size="lg" className="h-12 rounded-full bg-brand-blue-600 px-8 text-base font-bold text-white hover:bg-brand-blue-500">
            <Link href="/products">Commencer vos achats</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-immersive container mx-auto px-4 py-8 sm:py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-brand-blue-600">Sonko Shop</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Votre Panier</h1>
        </div>
        {cartItems.length > 0 && (
            <Button variant="outline" onClick={() => { clearCart(); toast({title: "Panier vidé"})}} className="rounded-full border-red-200 font-semibold text-red-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700">
                <XCircle className="mr-2 h-4 w-4" /> Vider le panier
            </Button>
        )}
      </div>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cartItems.map((item, index) => (
            <Card key={`${item.id}-${item.selectedSize || 'default'}-${JSON.stringify(item.customization)}-${index}`} className="glass-card stagger-item grid grid-cols-[80px_minmax(0,1fr)] items-start gap-3 p-3 sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:p-5" style={{ animationDelay: `${index * 60}ms` }}>
              <div className="product-stage relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl sm:h-24 sm:w-24">
                <ProductImage
                  src={item.imageUrls?.[0] || 'https://placehold.co/100x100.png'}
                  alt={item.name}
                  width={600}
                  sizes="100px"
                  className="product-shadow object-contain p-1.5"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0 flex-1 text-left">
                <h2 className="break-words text-base font-bold leading-snug tracking-tight sm:text-lg">{item.name}</h2>
                {item.selectedSize && <p className="text-sm text-muted-foreground">Taille: {item.selectedSize}</p>}
                {item.customization && (
                    <div className="mt-2 rounded-xl bg-muted/50 p-2.5 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1 font-semibold text-brand-blue-600"><Tag className="h-3 w-3"/> Personnalisation (+{((item.customizationCost || 0) * item.quantity).toLocaleString('fr-FR')} FCFA)</p>
                        <p>Nom: <span className="font-medium">{item.customization.name}</span></p>
                        <p>Numéro: <span className="font-medium">{item.customization.number}</span></p>
                        {item.customization.bottomText && <p>Texte bas: <span className="font-medium">{item.customization.bottomText}</span></p>}
                    </div>
                )}
                <p className="mt-2 text-lg font-black tracking-tight">
                  Total Article: {((item.priceInCart + (item.customizationCost || 0)) * item.quantity).toLocaleString('fr-FR')} FCFA
                 </p>
              </div>
              <div className="col-span-2 flex items-center justify-between gap-2 border-t border-neutral-950/5 pt-3 sm:col-span-1 sm:justify-start sm:border-0 sm:pt-0">
                <span className="text-sm font-semibold text-muted-foreground sm:hidden">Quantité</span>
                <div className="flex items-center space-x-2">
                <Button variant="outline" size="icon" onClick={() => handleUpdateQuantity(item, item.quantity - 1)} disabled={item.quantity <= 1} className="rounded-full">
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => handleUpdateQuantity(item, parseInt(e.target.value, 10))}
                    className="h-11 w-14 rounded-xl text-center font-bold"
                    min="1"
                    max={item.stock}
                  />
                <Button variant="outline" size="icon" onClick={() => handleUpdateQuantity(item, item.quantity + 1)} disabled={item.quantity >= item.stock} className="rounded-full">
                  <Plus className="h-4 w-4" />
                </Button>
                </div>
              <Button variant="ghost" size="icon" onClick={() => handleRemoveItem(item)} className="ml-auto min-h-11 min-w-11 rounded-full text-red-600 hover:bg-red-50 hover:text-red-700 sm:ml-0">
                <Trash2 className="h-5 w-5" />
                <span className="sr-only">Retirer</span>
              </Button>
              </div>
            </Card>
          ))}
        </div>
        <div className="lg:col-span-1">
          <Card className="overflow-hidden lg:sticky lg:top-24 rounded-[1.5rem] border-0 bg-neutral-950 text-white shadow-xl"> {/* Sticky summary */}
            <CardHeader>
              <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-brand-blue-400">À régler</p>
              <CardTitle className="text-xl font-black tracking-tight">Résumé de la commande</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between text-white/70">
                <span>Sous-total ({getCartTotalItems()} articles)</span>
                <span className="font-semibold text-white">{subtotal.toLocaleString('fr-FR')} FCFA</span>
              </div>
              <div className="flex justify-between text-white/70">
                <span>Livraison</span>
                <span className={shippingCost === 0 ? "font-semibold text-brand-green-400" : "font-semibold text-white"}>
                  {shippingCost > 0 ? `${shippingCost.toLocaleString('fr-FR')} FCFA` : 'Gratuite'}
                </span>
              </div>
              <FreeShippingBar subtotal={subtotal} dark />
              <DeliveryEstimate className="rounded-2xl bg-white/10 px-3.5 py-3 !text-brand-green-300" />
              <Separator className="bg-white/15" />
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold">Total Général</span>
                <span className="text-2xl font-black tracking-tight text-brand-blue-400">{grandTotal.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col space-y-3">
              <Button size="lg" className="h-12 w-full rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500" asChild>
                <Link href="/checkout">
                    <CreditCard className="mr-2 h-5 w-5" />
                    Passer à la caisse
                </Link>
              </Button>
               <Button asChild variant="outline" className="h-11 w-full rounded-full border-white/25 bg-transparent font-semibold text-white hover:bg-white/10 hover:text-white">
                <Link href="/products">Continuer les achats</Link>
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
