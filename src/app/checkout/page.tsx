'use client';

import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import FreeShippingBar from '@/components/FreeShippingBar';
import DeliveryEstimate from '@/components/DeliveryEstimate';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, Truck, Store, Banknote, Tag } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';
import { OrderStatus, type Order, type CustomerInfo, type OrderItem, type SiteSettings } from '@/types';
import { Badge } from '@/components/ui/badge';
import WaveLogo from '@/components/WaveLogo';


const checkoutFormSchema = z.object({
  fullName: z.string().min(3, "Le nom complet est requis (minimum 3 caractères).").optional(),
  phone: z.string().min(9, { message: "Le numéro de téléphone doit contenir au moins 9 chiffres." }).optional(),
  deliveryMethod: z.enum(['delivery', 'pickup'], {
    required_error: "Choisis livraison ou retrait en boutique."
  }),
  paymentMethod: z.enum(['cod', 'wave', 'onsite'], {
    required_error: "Vous devez sélectionner une méthode de paiement."
  }),
  address: z.string().optional(),
}).refine(data => {
  const identityOk = !!data.fullName && data.fullName.trim().length >= 3 && !!data.phone && data.phone.trim().length >= 9;
  if (!identityOk) return false;
  if (data.deliveryMethod === 'delivery') {
    return !!data.address && data.address.trim().length >= 1 && data.paymentMethod !== 'onsite';
  }
  return data.paymentMethod !== 'cod';
}, {
  message: "Veuillez remplir tous les champs requis pour la méthode sélectionnée.",
  path: ["fullName"], // This path is somewhat arbitrary, but a path is required.
});


type CheckoutFormValues = z.infer<typeof checkoutFormSchema>;

const WHATSAPP_NUMBER = "221784513633";

const generateWhatsAppMessage = (order: Order) => {
  const itemsText = order.items.map(item => {
    let itemText = `- ${item.productName} (x${item.quantity}) ${item.selectedSize ? `[${item.selectedSize}]` : ''}`;
    if (item.customization) {
      itemText += `\n  FLOCAGE: Nom: ${item.customization.name}, Num: ${item.customization.number}`;
      if (item.customization.bottomText) itemText += `, Bas: ${item.customization.bottomText}`;
    }
    return itemText;
  }).join('\n');

  const message = `
*Nouvelle Commande Sonko Shop !* ✅
-----------------------------------
*Commande ID:* ${order.id.substring(0, 8)}
*Client:* ${order.customerInfo.fullName}
*Téléphone:* ${order.customerInfo.phone}
*Livraison / retrait:* ${order.shippingAddress}
*Montant Total:* *${order.totalAmount.toLocaleString('fr-FR')} FCFA*
*Paiement:* ${order.paymentMethod === 'wave' ? 'Wave (à confirmer)' : order.paymentMethod === 'pickup' ? 'En boutique au retrait' : 'À la livraison'}
-----------------------------------
*Articles:*
${itemsText}
    `;
  return encodeURIComponent(message.trim());
};


export default function CheckoutPage() {
  const { cartItems, getCartSubtotal, getShippingCost, getCartGrandTotal, clearCart } = useCart();
  const { user, userData } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRedirectingToWave, setIsRedirectingToWave] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [isSettingsLoading, setIsSettingsLoading] = useState(true);

  const form = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutFormSchema),
    defaultValues: {
      fullName: '',
      address: '',
      phone: '',
      deliveryMethod: 'delivery',
      paymentMethod: 'cod',
    },
  });

  useEffect(() => {
    if (userData) {
      form.setValue('fullName', userData.fullName);
      if (userData.phone) {
        form.setValue('phone', userData.phone);
      }
      if (userData.address) {
        form.setValue('address', userData.address);
      }
    }
  }, [userData, form]);

  const paymentMethod = form.watch('paymentMethod');
  const deliveryMethod = form.watch('deliveryMethod');
  const isPickup = deliveryMethod === 'pickup';
  const subtotal = getCartSubtotal();
  const baseShippingCost = getShippingCost(subtotal);
  const shippingCost = isPickup ? 0 : baseShippingCost;

  // Paiement cohérent avec le mode choisi : pas de « à la livraison »
  // en retrait, pas de « sur place » en livraison.
  useEffect(() => {
    if (isPickup && paymentMethod === 'cod') form.setValue('paymentMethod', 'onsite');
    if (!isPickup && paymentMethod === 'onsite') form.setValue('paymentMethod', 'cod');
  }, [isPickup, paymentMethod, form]);
  const grandTotal = subtotal + shippingCost;


  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      setIsSettingsLoading(true);
      try {
        const settingsDocRef = doc(db, 'site_settings', 'config');
        const docSnap = await getDoc(settingsDocRef);
        if (docSnap.exists()) {
          setSettings(docSnap.data() as SiteSettings);
        } else {
          console.error("Site settings document not found. Using default values with Wave disabled.");
          toast({
            variant: "destructive",
            title: "Configuration manquante",
            description: "Les paramètres du site sont introuvables. Paiement Wave désactivé.",
          });
          setSettings({ waveEnabled: false, pickupEnabled: true, wavePaymentUrl: '', codEnabled: true, siteName: 'Sonko Shop', siteDescription: '', contactEmail: '', contactPhone: '' });
        }
      } catch (error) {
        console.error("Error fetching site settings:", error);
        toast({
          variant: "destructive",
          title: "Erreur de configuration",
          description: "Impossible de charger les options de paiement. Seuls les paiements par défaut sont disponibles.",
        });
        setSettings({ waveEnabled: false, pickupEnabled: true, wavePaymentUrl: '', codEnabled: true, siteName: 'Sonko Shop', siteDescription: '', contactEmail: '', contactPhone: '' });
      } finally {
        setIsSettingsLoading(false);
      }
    };
    fetchSettings();
  }, [toast]);

  useEffect(() => {
    if (!hydrated) return;

    if (cartItems.length === 0 && grandTotal === 0 && !isProcessing && !isRedirectingToWave) {
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/checkout/success')) {
        router.push('/cart');
      }
    }
  }, [cartItems, grandTotal, isProcessing, isRedirectingToWave, router, hydrated]);


  const onSubmit = async (data: CheckoutFormValues) => {
    if (isProcessing) return;
    setIsProcessing(true);

    const orderItems: OrderItem[] = cartItems.map(item => ({
      productId: item.id,
      productName: item.name,
      quantity: item.quantity,
      price: item.priceInCart,
      selectedSize: item.selectedSize || '',
      imageUrl: item.imageUrls?.[0] || '',
      customization: item.customization ? {
        name: item.customization.name,
        number: item.customization.number,
        bottomText: item.customization.bottomText || null,
      } : null,
      customizationCost: item.customizationCost || 0,
    }));

    const customerInfo: CustomerInfo = {
      fullName: data.fullName!,
      address: data.address || '',
      phone: data.phone!,
    };

    const isPickupOrder = data.deliveryMethod === 'pickup';
    const shippingAddress = isPickupOrder ? "Retrait en boutique à Tivaouane Peulh (confirmation WhatsApp)" : data.address!;
    // Valeurs stockées inchangées pour les règles Firestore :
    // cod = livraison payée à la réception, pickup = retrait payé sur place, wave = Wave.
    const storedPaymentMethod = data.paymentMethod === 'wave' ? 'wave' : isPickupOrder ? 'pickup' : 'cod';

    // Wave : commande créée d'abord (invité autorisé), puis session Wave côté serveur.
    if (data.paymentMethod === 'wave') {
      setIsRedirectingToWave(true);
      try {
        const payload = {
          customerInfo, items: orderItems, subtotal, shippingCost,
          totalAmount: grandTotal, status: OrderStatus.WavePending,
          paymentMethod: storedPaymentMethod, shippingAddress, orderDate: serverTimestamp(),
          ...(user ? { userId: user.uid } : {}),
        };
        const docRef = await addDoc(collection(db, 'orders'), payload);
        const res = await fetch('/api/wave/checkout', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderId: docRef.id }),
        });
        const waveData = await res.json().catch(() => null);
        if (res.ok && waveData?.checkout_url) { window.location.href = waveData.checkout_url; return; }
        // Repli manuel sûr : lien marchand Wave + confirmation WhatsApp.
        // La commande reste « En attente de paiement Wave » tant que Lélé
        // n'a pas vu l'argent dans son appli Wave Business.
        const payUrl = settings?.wavePaymentUrl;
        if (!payUrl) throw new Error(waveData?.error || 'Paiement Wave indisponible pour le moment.');
        sessionStorage.setItem('lastSuccessfulOrder', JSON.stringify({
          id: docRef.id, customerInfo, items: orderItems, subtotal, shippingCost,
          totalAmount: grandTotal, status: OrderStatus.WavePending,
          paymentMethod: storedPaymentMethod, shippingAddress, orderDate: new Date().toISOString(),
        }));
        const sep = payUrl.includes('?') ? '&' : '?';
        window.open(`${payUrl}${sep}amount=${Math.round(grandTotal)}`, '_blank');
        clearCart();
        router.push('/checkout/success?wave_manual=1');
      } catch (error: any) {
        toast({ variant: "destructive", title: "Échec Wave", description: error.message });
        setIsProcessing(false);
        setIsRedirectingToWave(false);
      }
      return;
    }

    // --- COD and Pickup Flow ---
    const orderStatus = OrderStatus.Pending;

    const basePayload: Omit<Order, 'id' | 'orderDate'> = {
      customerInfo,
      items: orderItems,
      subtotal: subtotal,
      shippingCost: shippingCost,
      totalAmount: grandTotal,
      status: orderStatus,
      paymentMethod: storedPaymentMethod,
      shippingAddress: shippingAddress,
    };

    const orderDataPayload = user ? { ...basePayload, userId: user.uid, orderDate: serverTimestamp() } : { ...basePayload, orderDate: serverTimestamp() };

    try {
      const docRef = await addDoc(collection(db, "orders"), orderDataPayload);

      const orderDataForDisplay: Order = {
        ...basePayload,
        id: docRef.id,
        orderDate: new Date().toISOString(),
      };

      if (typeof window !== 'undefined') {
        sessionStorage.setItem('lastSuccessfulOrder', JSON.stringify(orderDataForDisplay));

        // Open WhatsApp - using location.href for better iOS compatibility
        const message = generateWhatsAppMessage(orderDataForDisplay);
        const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;

        // Try to open in new tab first (works on desktop and some mobile browsers)
        const whatsappWindow = window.open(whatsappUrl, '_blank');

        // If popup was blocked or on iOS, use direct navigation after a delay
        if (!whatsappWindow || whatsappWindow.closed || typeof whatsappWindow.closed === 'undefined') {
          // Save current page to return to
          setTimeout(() => {
            window.location.href = whatsappUrl;
          }, 100);
        }
      }

      clearCart();

      toast({
        title: "Commande confirmée!",
        description: "Votre commande a été enregistrée. Notification en cours...",
      });
      router.push(`/checkout/success`);

    } catch (error: any) {
      console.error("Error during order processing:", error);
      let errorMessage = "Impossible d'enregistrer votre commande. Veuillez réessayer.";
      if (error.code) {
        errorMessage = `Erreur Firestore (${error.code}): ${error.message}. Veuillez contacter le support.`;
      }
      toast({ variant: "destructive", title: "Échec de la commande", description: errorMessage });
      setIsProcessing(false);
    }
  };

  if (!hydrated || isSettingsLoading) {
    return (
      <div className="page-immersive container mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-200px)]">
          <Loader2 className="h-12 w-12 animate-spin text-brand-blue-600" />
        </div>
      </div>
    );
  }

  if (cartItems.length === 0 && grandTotal === 0 && !isProcessing) {
    return (
      <div className="page-immersive container mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-200px)]">
          <Loader2 className="h-12 w-12 animate-spin text-brand-blue-600 mb-4" />
          <p className="text-muted-foreground">Votre panier est vide. Redirection...</p>
        </div>
      </div>
    );
  }


  return (
    <div className="page-immersive container mx-auto px-4 py-8 sm:py-10">
      <div className="immersive-hero-band mb-6 px-6 py-10 sm:px-10">
        <p aria-hidden className="text-outline pointer-events-none absolute -right-2 top-2 select-none text-7xl font-black leading-none tracking-tighter sm:text-8xl">
          CAISSE
        </p>
        <div className="relative">
          <p className="band-kicker">Dernière étape</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">Finaliser la Commande</h1>
          <ol className="mt-7 flex flex-wrap gap-2 text-sm font-semibold">
            <li className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 backdrop-blur">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-blue-600 text-xs font-black">1</span>
              Informations
            </li>
            <li className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 backdrop-blur">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-blue-600 text-xs font-black">2</span>
              Livraison &amp; paiement
            </li>
            <li className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-white/70 backdrop-blur">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-xs font-black text-white">3</span>
              Confirmation
            </li>
          </ol>
        </div>
      </div>
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <Card className="glass-card stagger-item">
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-xl font-black tracking-tight">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-sm font-black text-white">1</span>
                    Informations Client
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="fullName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom Complet</FormLabel>
                        <FormControl>
                          <Input placeholder="Ex: Assane Ba" {...field} value={field.value ?? ''} disabled={isProcessing} className="h-11 rounded-xl" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Numéro de Téléphone</FormLabel>
                        <FormControl>
                          <Input type="tel" placeholder="Ex: +221781234567" {...field} value={field.value ?? ''} disabled={isProcessing} className="h-11 rounded-xl" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {!isPickup && (
                    <FormField
                      control={form.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Adresse de Livraison</FormLabel>
                          <FormControl>
                            <Input placeholder="Ex: Cité Keur Gorgui, Villa 22B, Dakar" {...field} value={field.value ?? ''} disabled={isProcessing} className="h-11 rounded-xl" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </CardContent>
              </Card>

              <Card className="glass-card stagger-item" style={{ animationDelay: '60ms' }}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-xl font-black tracking-tight">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-sm font-black text-white">2</span>
                    Livraison ou retrait
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <FormField
                    control={form.control}
                    name="deliveryMethod"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormControl>
                          <RadioGroup onValueChange={field.onChange} value={field.value} className="flex flex-col space-y-3" disabled={isProcessing}>
                            <FormItem className="flex items-start space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-brand-blue-300 has-[:checked]:border-brand-blue-600 has-[:checked]:bg-brand-blue-50/60">
                              <FormControl><RadioGroupItem value="delivery" disabled={isProcessing} className="mt-1" /></FormControl>
                              <FormLabel className="flex cursor-pointer items-start text-base font-semibold">
                                <Truck className="mr-3 mt-0.5 h-6 w-6 shrink-0 text-brand-blue-600" />
                                <span>Livraison
                                  <span className="block text-sm font-normal text-muted-foreground">
                                    {baseShippingCost === 0 ? 'Offerte pour ta commande.' : '1 000 FCFA, offerte dès 50 000 FCFA d\'achat.'} Commandé avant 17h, livré demain à Dakar.
                                  </span>
                                </span>
                              </FormLabel>
                            </FormItem>
                            {settings?.pickupEnabled && (
                              <FormItem className="flex items-start space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-brand-blue-300 has-[:checked]:border-brand-blue-600 has-[:checked]:bg-brand-blue-50/60">
                                <FormControl><RadioGroupItem value="pickup" disabled={isProcessing} className="mt-1" /></FormControl>
                                <FormLabel className="flex cursor-pointer items-start text-base font-semibold">
                                  <Store className="mr-3 mt-0.5 h-6 w-6 shrink-0 text-brand-blue-600" />
                                  <span>Retrait en boutique — gratuit
                                    <span className="block text-sm font-normal text-muted-foreground">À Tivaouane Peulh. On te confirme sur WhatsApp quand ta commande est prête, avant que tu te déplaces.</span>
                                  </span>
                                </FormLabel>
                              </FormItem>
                            )}
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {!isPickup && <DeliveryEstimate className="rounded-2xl bg-brand-green-600/10 px-3.5 py-3" />}
                </CardContent>
              </Card>

              <Card className="glass-card stagger-item" style={{ animationDelay: '120ms' }}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-3 text-xl font-black tracking-tight">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-sm font-black text-white">3</span>
                    Paiement
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="paymentMethod"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormControl>
                          <RadioGroup onValueChange={field.onChange} value={field.value} className="flex flex-col space-y-3" disabled={isProcessing}>
                            {!isPickup && settings?.codEnabled && (
                              <FormItem className="flex items-start space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-brand-blue-300 has-[:checked]:border-brand-blue-600 has-[:checked]:bg-brand-blue-50/60">
                                <FormControl><RadioGroupItem value="cod" disabled={isProcessing} className="mt-1" /></FormControl>
                                <FormLabel className="flex cursor-pointer items-start text-base font-semibold">
                                  <Banknote className="mr-3 mt-0.5 h-6 w-6 shrink-0 text-brand-blue-600" />
                                  <span>Payer à la livraison
                                    <span className="block text-sm font-normal text-muted-foreground">Tu paies en espèces quand tu reçois ton produit.</span>
                                  </span>
                                </FormLabel>
                              </FormItem>
                            )}
                            {isPickup && (
                              <FormItem className="flex items-start space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-brand-blue-300 has-[:checked]:border-brand-blue-600 has-[:checked]:bg-brand-blue-50/60">
                                <FormControl><RadioGroupItem value="onsite" disabled={isProcessing} className="mt-1" /></FormControl>
                                <FormLabel className="flex cursor-pointer items-start text-base font-semibold">
                                  <Banknote className="mr-3 mt-0.5 h-6 w-6 shrink-0 text-brand-blue-600" />
                                  <span>Payer en boutique
                                    <span className="block text-sm font-normal text-muted-foreground">Tu paies sur place quand tu récupères ta commande.</span>
                                  </span>
                                </FormLabel>
                              </FormItem>
                            )}
                            {settings?.waveEnabled && (
                              <FormItem className="flex items-start space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-brand-blue-300 has-[:checked]:border-brand-blue-600 has-[:checked]:bg-brand-blue-50/60">
                                <FormControl><RadioGroupItem value="wave" disabled={isProcessing} className="mt-1" /></FormControl>
                                <FormLabel className="flex cursor-pointer items-start text-base font-semibold">
                                  <WaveLogo className="mr-3 h-10 w-10 shrink-0" />
                                  <span className="min-w-0">Payer avec <span className="font-black">Wave</span>
                                    <span className="block text-sm font-normal text-muted-foreground">
                                      Après avoir confirmé, un lien Wave s&apos;ouvre avec le montant exact : paie dessus, puis confirme sur WhatsApp avec ton numéro de commande. On prépare ta commande dès que le paiement est vu de notre côté.
                                    </span>
                                  </span>
                                </FormLabel>
                              </FormItem>
                            )}
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <Button
                type="submit"
                size="lg"
                className="h-12 w-full rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500"
                disabled={isProcessing || cartItems.length === 0 || !form.formState.isValid || !hydrated || isSettingsLoading}
              >
                {isProcessing ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : ''}
                {isProcessing ? (isRedirectingToWave ? 'Redirection vers Wave...' : 'Traitement...') : `Confirmer la commande — ${grandTotal.toLocaleString('fr-FR')} FCFA`}
              </Button>
            </form>
          </Form>
        </div>

        <div className="lg:col-span-1">
          <Card className="overflow-hidden lg:sticky lg:top-24 rounded-[1.5rem] border-0 bg-neutral-950 text-white shadow-xl">
            <CardHeader>
              <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-brand-blue-400">À régler</p>
              <CardTitle className="text-xl font-black tracking-tight">Résumé de votre commande</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {cartItems.map((item, index) => (
                <div key={`${item.id}-${item.selectedSize || 'default'}-${JSON.stringify(item.customization)}-${index}`} className="flex justify-between items-start text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold leading-snug">{item.name} (x{item.quantity})</p>
                    {item.selectedSize && <p className="text-xs text-white/60">Taille: {item.selectedSize}</p>}
                    {item.customization && (
                      <p className="flex items-center gap-1 text-xs text-sky-300">
                        <Tag className="h-3 w-3" /> Flocage: {item.customization.name}, {item.customization.number}
                      </p>
                    )}
                  </div>
                  <p className="ml-4 shrink-0 font-semibold">{((item.priceInCart + (item.customizationCost || 0)) * item.quantity).toLocaleString('fr-FR')} FCFA</p>
                </div>
              ))}
              <Separator className="bg-white/15" />
              {!isPickup && <FreeShippingBar subtotal={subtotal} dark />}
              {!isPickup && <DeliveryEstimate className="rounded-2xl bg-white/10 px-3.5 py-3 !text-brand-green-300" />}
              <div className="flex justify-between text-white/70">
                <span>Sous-total</span>
                <span className="font-semibold text-white">{subtotal.toLocaleString('fr-FR')} FCFA</span>
              </div>
              <div className="flex justify-between text-white/70">
                <span>{isPickup ? 'Retrait en boutique' : 'Livraison'}</span>
                <span className={shippingCost === 0 ? "font-semibold text-brand-green-400" : "font-semibold text-white"}>
                  {shippingCost > 0 ? `${shippingCost.toLocaleString('fr-FR')} FCFA` : 'Gratuite'}
                </span>
              </div>
              <Separator className="bg-white/15" />
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold">Total Général</span>
                <span className="text-2xl font-black tracking-tight text-brand-blue-400">{grandTotal.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
