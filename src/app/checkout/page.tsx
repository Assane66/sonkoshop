'use client';

import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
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
import { Loader2, Truck, Store, Edit, Tag } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';
import { OrderStatus, type Order, type CustomerInfo, type OrderItem, type SiteSettings } from '@/types';
import { Badge } from '@/components/ui/badge';


const checkoutFormSchema = z.object({
  fullName: z.string().min(3, "Le nom complet est requis (minimum 3 caractères).").optional(),
  phone: z.string().min(9, { message: "Le numéro de téléphone doit contenir au moins 9 chiffres." }).optional(),
  paymentMethod: z.enum(['cod', 'wave', 'pickup'], {
    required_error: "Vous devez sélectionner une méthode de paiement."
  }),
  address: z.string().optional(),
}).refine(data => {
  if (data.paymentMethod === 'cod' || data.paymentMethod === 'wave') {
    return !!data.fullName && data.fullName.trim().length >= 3 && !!data.phone && data.phone.trim().length >= 9 && !!data.address && data.address.trim().length >= 1;
  }
  if (data.paymentMethod === 'pickup') {
    return !!data.fullName && data.fullName.trim().length >= 3 && !!data.phone && data.phone.trim().length >= 9;
  }
  return true;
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
*Adresse:* ${order.shippingAddress}
*Montant Total:* *${order.totalAmount.toLocaleString('fr-FR')} FCFA*
*Paiement:* ${order.paymentMethod}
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
  const subtotal = getCartSubtotal();
  const baseShippingCost = getShippingCost(subtotal);
  const shippingCost = paymentMethod === 'pickup' ? 0 : baseShippingCost;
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

    const shippingAddress = data.paymentMethod === 'pickup' ? "Retrait en boutique" : data.address!;

    // Wave : commande créée d'abord (invité autorisé), puis session Wave côté serveur.
    if (data.paymentMethod === 'wave') {
      setIsRedirectingToWave(true);
      try {
        const payload = {
          customerInfo, items: orderItems, subtotal, shippingCost,
          totalAmount: grandTotal, status: OrderStatus.WavePending,
          paymentMethod: 'wave' as const, shippingAddress, orderDate: serverTimestamp(),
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
          paymentMethod: 'wave', shippingAddress, orderDate: new Date().toISOString(),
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
      paymentMethod: data.paymentMethod,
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
          <Loader2 className="h-12 w-12 animate-spin text-red-600" />
        </div>
      </div>
    );
  }

  if (cartItems.length === 0 && grandTotal === 0 && !isProcessing) {
    return (
      <div className="page-immersive container mx-auto px-4 py-8">
        <div className="flex flex-col items-center justify-center min-h-[calc(100vh-200px)]">
          <Loader2 className="h-12 w-12 animate-spin text-red-600 mb-4" />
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
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs font-black">1</span>
              Informations
            </li>
            <li className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 backdrop-blur">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-xs font-black">2</span>
              Paiement &amp; livraison
            </li>
            <li className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-white/70 backdrop-blur">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-xs font-black text-white">3</span>
              Confirmation
            </li>
          </ol>
        </div>
      </div>
      {!user && (
        <Card className="glass-card stagger-item mb-6 border-red-100 bg-red-50/60">
          <CardHeader>
            <CardTitle className="font-black tracking-tight">Commande sans compte</CardTitle>
            <CardDescription>
              Aucun compte requis : remplis juste tes coordonnées ci-dessous. Déjà client ?{' '}
              <Link href="/login?from=/checkout" className="font-bold text-red-600 hover:underline">Se connecter</Link>
              {' '}pour retrouver tes commandes.
            </CardDescription>
          </CardHeader>
        </Card>
      )}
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

                  {paymentMethod !== 'pickup' && (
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
                    Méthode de Paiement &amp; Livraison
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="paymentMethod"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="flex flex-col space-y-3"
                            disabled={isProcessing}
                          >
                            {settings?.codEnabled && (
                              <FormItem className="flex items-center space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-red-300 has-[:checked]:border-red-600 has-[:checked]:bg-red-50/60">
                                <FormControl>
                                  <RadioGroupItem value="cod" disabled={isProcessing} />
                                </FormControl>
                                <FormLabel className="flex cursor-pointer items-center text-base font-semibold">
                                  <Truck className="mr-3 h-6 w-6 text-red-600" />
                                  Payer à la livraison
                                </FormLabel>
                              </FormItem>
                            )}
                            {settings?.pickupEnabled && (
                              <FormItem className="flex items-center space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-red-300 has-[:checked]:border-red-600 has-[:checked]:bg-red-50/60">
                                <FormControl>
                                  <RadioGroupItem value="pickup" disabled={isProcessing} />
                                </FormControl>
                                <FormLabel className="flex cursor-pointer items-center text-base font-semibold">
                                  <Store className="mr-3 h-6 w-6 text-red-600" />
                                  Récupérer en boutique (Paiement sur place)
                                </FormLabel>
                              </FormItem>
                            )}
                            {settings?.waveEnabled && (
                              <FormItem className="flex items-center space-x-3 space-y-0 rounded-2xl border-2 p-4 transition-colors hover:border-red-300 has-[:checked]:border-red-600 has-[:checked]:bg-red-50/60">
                                <FormControl>
                                  <RadioGroupItem value="wave" disabled={isProcessing} />
                                </FormControl>
                                <FormLabel className="flex cursor-pointer items-center text-base font-semibold">
                                  <svg viewBox="0 0 110 110" fill="none" xmlns="http://www.w3.org/2000/svg" className="mr-3 h-6 w-6"><path d="M13.577 109.354C8.02 109.354 3.5 104.835 3.5 99.277V10.444C3.5 4.886 8.02 0.368 13.577 0.368H95.828C101.386 0.368 105.904 4.886 105.904 10.444V99.277C105.904 104.835 101.386 109.354 95.828 109.354H13.577Z" fill="#00A9E7"></path><path d="M91.794 43.65C88.48 40.336 79.32 37.021 70.424 37.021C59.638 37.021 51.27 40.336 46.822 43.65L45.674 44.534C45.145 44.807 44.617 44.807 44.088 44.534L39.375 42.396C36.326 40.864 32.467 40.055 28.872 40.055C25.012 40.055 21.417 41.128 18.368 42.924V21.02C22.711 19.224 27.863 18.15 33.28 18.15C43.538 18.15 51.905 21.465 56.089 24.514L57.237 25.397C57.766 25.671 58.294 25.671 58.823 25.397L63.271 23.26C66.585 21.727 70.18 21.199 73.505 21.199C76.83 21.199 80.155 21.727 83.204 22.799V43.65H91.794Z" fill="#042A3A"></path><path d="M91.793 65.971C88.479 69.285 79.319 72.6 70.423 72.6C59.637 72.6 51.269 69.285 46.821 65.971L45.673 65.088C45.144 64.815 44.616 64.815 44.087 65.088L39.374 67.226C36.325 68.758 32.466 69.567 28.871 69.567C25.011 69.567 21.416 68.494 18.367 66.698V88.601C22.71 90.397 27.862 91.47 33.279 91.47C43.537 91.47 51.904 88.155 56.088 85.106L57.236 84.223C57.765 83.95 58.293 83.95 58.822 84.223L63.27 86.36C66.584 87.892 70.179 88.42 73.504 88.42C76.829 88.42 80.154 87.892 83.203 86.82V65.971H91.793Z" fill="white"></path></svg>
                                  Payer avec Wave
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
                className="h-12 w-full rounded-full bg-red-600 text-base font-bold text-white hover:bg-red-500"
                disabled={isProcessing || cartItems.length === 0 || !form.formState.isValid || !hydrated || isSettingsLoading}
              >
                {isProcessing ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : ''}
                {isProcessing ? (isRedirectingToWave ? 'Redirection vers Wave...' : 'Traitement...') : 'Confirmer la Commande & Notifier'}
              </Button>
            </form>
          </Form>
        </div>

        <div className="lg:col-span-1">
          <Card className="overflow-hidden lg:sticky lg:top-24 rounded-[1.5rem] border-0 bg-neutral-950 text-white shadow-xl">
            <CardHeader>
              <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-red-400">À régler</p>
              <CardTitle className="text-xl font-black tracking-tight">Résumé de votre commande</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {cartItems.map((item, index) => (
                <div key={`${item.id}-${item.selectedSize || 'default'}-${JSON.stringify(item.customization)}-${index}`} className="flex justify-between items-start text-sm">
                  <div className="flex-grow">
                    <p className="font-semibold">{item.name} (x{item.quantity})</p>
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
              <div className="flex justify-between text-white/70">
                <span>Sous-total</span>
                <span className="font-semibold text-white">{subtotal.toLocaleString('fr-FR')} FCFA</span>
              </div>
              <div className="flex justify-between text-white/70">
                <span>Livraison</span>
                <span className={shippingCost === 0 ? "font-semibold text-green-400" : "font-semibold text-white"}>
                  {shippingCost > 0 ? `${shippingCost.toLocaleString('fr-FR')} FCFA` : 'Gratuite'}
                </span>
              </div>
              <Separator className="bg-white/15" />
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold">Total Général</span>
                <span className="text-2xl font-black tracking-tight text-red-400">{grandTotal.toLocaleString('fr-FR')} FCFA</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
