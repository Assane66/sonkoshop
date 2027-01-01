'use client';

/**
 * Commande sans inscription, courte et claire (mobile d'abord) :
 * nom, téléphone sénégalais, livraison ou retrait, adresse simple
 * (région / ville / quartier / adresse) requise seulement en livraison,
 * paiement Wave manuel existant, à la livraison ou au retrait.
 * Enregistrement Firestore et forme de commande inchangés (admin compatible).
 */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { addDoc, collection, doc, getDoc, serverTimestamp } from 'firebase/firestore';
import { Loader2, Store, Truck } from 'lucide-react';
import { useCart, FREE_SHIPPING_THRESHOLD } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { OrderStatus, type CustomerInfo, type Order, type OrderItem, type SiteSettings } from '@/types';
import WaveLogo from '@/components/WaveLogo';

const WHATSAPP_NUMBER = '221787596518';
const fmt = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;

/** Téléphone sénégalais raisonnable : 9 chiffres commençant par 7, +221 accepté. */
export function normalizeSenegalPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, '').replace(/^\+/, '');
  const local = digits.startsWith('221') ? digits.slice(3) : digits;
  return /^7\d{8}$/.test(local) ? local : null;
}

type DeliveryMode = 'livraison' | 'retrait';
type PayChoice = 'wave' | 'cod' | 'pickup';

const inputClass =
  'min-h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900 outline-none focus:border-brand-blue-600';
const labelClass = 'mb-1 block text-sm font-bold text-neutral-900';

function whatsAppOrderUrl(order: Order, mode: DeliveryMode) {
  const items = order.items
    .map((i) => {
      let line = `- ${i.productName} x${i.quantity}${i.selectedSize ? ` (taille ${i.selectedSize})` : ''} : ${fmt((i.price + (i.customizationCost || 0)) * i.quantity)}`;
      if (i.customization) line += `\n  Flocage : ${i.customization.name}, ${i.customization.number}${i.customization.bottomText ? `, ${i.customization.bottomText}` : ''}`;
      return line;
    })
    .join('\n');
  const pay =
    order.paymentMethod === 'wave'
      ? 'Wave (en attente de confirmation du paiement reçu)'
      : order.paymentMethod === 'pickup'
        ? 'Paiement au retrait'
        : 'Paiement à la livraison';
  const message = [
    '*Nouvelle commande Sonko Shop*',
    `Numéro de commande : ${order.id}`,
    `Nom : ${order.customerInfo.fullName}`,
    `Téléphone : ${order.customerInfo.phone}`,
    mode === 'retrait' ? 'Retrait en boutique' : `Livraison : ${order.shippingAddress}`,
    `Paiement : ${pay}`,
    '',
    items,
    '',
    `Sous-total : ${fmt(order.subtotal || 0)}`,
    `Livraison : ${order.shippingCost ? fmt(order.shippingCost) : 'Offerte'}`,
    `*Total : ${fmt(order.totalAmount)}*`,
  ].join('\n');
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export default function CheckoutPage() {
  const { cartItems, cartReady, getCartSubtotal, getShippingCost, clearCart } = useCart();
  const { user, userData } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [mode, setMode] = useState<DeliveryMode>('livraison');
  const [region, setRegion] = useState('');
  const [ville, setVille] = useState('');
  const [quartier, setQuartier] = useState('');
  const [adresse, setAdresse] = useState('');
  const [pay, setPay] = useState<PayChoice>('cod');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const submittingRef = useRef(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  useEffect(() => {
    if (userData) {
      setFullName((v) => v || userData.fullName || '');
      if (userData.phone) setPhone((v) => v || userData.phone || '');
    }
  }, [userData]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'site_settings', 'config'));
        if (!cancelled && snap.exists()) setSettings(snap.data() as SiteSettings);
      } catch {
        // Réglages illisibles : on garde les choix par défaut ci-dessous.
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const waveEnabled = settings ? settings.waveEnabled && !!settings.wavePaymentUrl : true;
  const codEnabled = settings ? settings.codEnabled : true;
  const pickupEnabled = settings ? settings.pickupEnabled : true;

  const subtotal = getCartSubtotal();
  const shippingCost = mode === 'retrait' ? 0 : getShippingCost(subtotal);
  const grandTotal = subtotal + shippingCost;
  const missingSize = cartItems.filter((i) => (i.sizes || []).filter(Boolean).length > 0 && !i.selectedSize);

  // Garde les choix de paiement cohérents avec le mode choisi.
  useEffect(() => {
    if (mode === 'retrait' && pay === 'cod') setPay(waveEnabled ? 'wave' : 'pickup');
    if (mode === 'livraison' && pay === 'pickup') setPay(codEnabled ? 'cod' : 'wave');
  }, [mode, pay, waveEnabled, codEnabled]);

  const validate = (): string | null => {
    const e: Record<string, string> = {};
    if (fullName.trim().length < 3) e.fullName = 'Écris ton nom complet.';
    const normalized = normalizeSenegalPhone(phone);
    if (!normalized) e.phone = 'Numéro sénégalais invalide : 9 chiffres commençant par 7 (ex. 78 123 45 67).';
    if (mode === 'livraison') {
      if (!region.trim()) e.region = 'Région requise pour la livraison.';
      if (!ville.trim()) e.ville = 'Ville requise pour la livraison.';
      if (!quartier.trim()) e.quartier = 'Quartier requis pour la livraison.';
      if (!adresse.trim()) e.adresse = 'Adresse requise pour la livraison.';
    }
    setErrors(e);
    return normalized && Object.keys(e).length === 0 ? normalized : null;
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submittingRef.current || isProcessing) return; // anti double-clic
    if (cartItems.length === 0) return;
    if (missingSize.length > 0) {
      toast({ variant: 'destructive', title: 'Taille manquante', description: 'Choisis la taille des produits concernés depuis leur fiche.' });
      return;
    }
    const normalizedPhone = validate();
    if (!normalizedPhone) return;

    submittingRef.current = true;
    setIsProcessing(true);

    const orderItems: OrderItem[] = cartItems.map((item) => ({
      productId: item.id,
      productName: item.name,
      quantity: item.quantity,
      price: item.priceInCart,
      selectedSize: item.selectedSize || '',
      imageUrl: item.imageUrls?.[0] || '',
      customization: item.customization
        ? { name: item.customization.name, number: item.customization.number, bottomText: item.customization.bottomText || null }
        : null,
      customizationCost: item.customizationCost || 0,
    }));

    const fullAddress =
      mode === 'retrait'
        ? 'Retrait en boutique'
        : [adresse.trim(), quartier.trim(), ville.trim(), region.trim()].filter(Boolean).join(', ');
    const customerInfo: CustomerInfo = {
      fullName: fullName.trim(),
      address: mode === 'retrait' ? '' : fullAddress,
      phone: normalizedPhone,
    };
    const paymentMethod: PayChoice = mode === 'retrait' && pay === 'cod' ? 'pickup' : pay;
    const status = paymentMethod === 'wave' ? OrderStatus.WavePending : OrderStatus.Pending;

    // Même forme de document qu'avant : règles Firestore et admin inchangés.
    const payload = {
      customerInfo,
      items: orderItems,
      subtotal,
      shippingCost,
      totalAmount: grandTotal,
      status,
      paymentMethod,
      shippingAddress: fullAddress,
      orderDate: serverTimestamp(),
      ...(user ? { userId: user.uid } : {}),
    };

    try {
      const docRef = await addDoc(collection(db, 'orders'), payload);
      const order: Order = {
        id: docRef.id,
        customerInfo,
        items: orderItems,
        subtotal,
        shippingCost,
        totalAmount: grandTotal,
        status,
        paymentMethod,
        shippingAddress: fullAddress,
        orderDate: new Date().toISOString(),
      };
      sessionStorage.setItem('lastSuccessfulOrder', JSON.stringify(order));

      if (paymentMethod === 'wave') {
        // Session Wave serveur si disponible, sinon lien marchand manuel (admin).
        let checkoutUrl: string | null = null;
        try {
          const res = await fetch('/api/wave/checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId: docRef.id }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.checkout_url) checkoutUrl = data.checkout_url;
        } catch { /* repli manuel ci-dessous */ }
        clearCart();
        if (checkoutUrl) { window.location.href = checkoutUrl; return; }
        const payUrl = settings?.wavePaymentUrl;
        if (payUrl) {
          const sep = payUrl.includes('?') ? '&' : '?';
          window.open(`${payUrl}${sep}amount=${Math.round(grandTotal)}`, '_blank');
        }
        router.push('/checkout/success?wave_manual=1');
        return;
      }

      // Notification boutique existante : WhatsApp avec le détail complet.
      window.open(whatsAppOrderUrl(order, mode), '_blank');
      clearCart();
      router.push('/checkout/success');
    } catch (error) {
      console.error('Commande impossible :', error);
      toast({
        variant: 'destructive',
        title: 'Commande non enregistrée',
        description: 'Vérifie ta connexion puis réessaie. Ton panier est toujours là.',
      });
      submittingRef.current = false;
      setIsProcessing(false);
    }
  };

  if (!cartReady) {
    return (
      <div className="container mx-auto flex min-h-[50vh] items-center justify-center px-4 py-10">
        <Loader2 className="h-10 w-10 animate-spin text-brand-blue-600" aria-label="Chargement du panier" />
      </div>
    );
  }

  if (cartItems.length === 0 && !isProcessing) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-12 text-center">
        <h1 className="text-2xl font-black text-neutral-900">Ton panier est vide</h1>
        <p className="mt-2 text-neutral-600">Ajoute un produit avant de commander.</p>
        <Link href="/products" className="apple-pressable mt-6 flex min-h-12 items-center justify-center rounded-full bg-brand-green-600 px-6 font-bold text-white">
          Voir la boutique
        </Link>
      </div>
    );
  }

  const payOptions: { value: PayChoice; label: string; hint: string; show: boolean }[] = [
    { value: 'wave', label: 'Payer avec Wave', hint: 'Lien marchand Sonko Shop, puis confirmation WhatsApp.', show: waveEnabled },
    { value: 'cod', label: 'Payer à la livraison', hint: 'En espèces au livreur quand tu reçois ta commande.', show: mode === 'livraison' && codEnabled },
    { value: 'pickup', label: 'Payer au retrait', hint: 'En espèces à la boutique, ou Wave avant le retrait.', show: mode === 'retrait' && pickupEnabled },
  ];

  return (
    <div className="container mx-auto max-w-2xl px-4 pb-36 pt-6 sm:py-10 md:pb-10">
      <h1 className="text-3xl font-black tracking-tight text-neutral-900">Finaliser la commande</h1>
      <p className="mt-1 text-neutral-600">Sans inscription. On confirme avec toi sur WhatsApp.</p>

      <form onSubmit={onSubmit} className="mt-6 space-y-6" noValidate>
        <section className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6">
          <h2 className="text-lg font-black text-neutral-900">1. Tes coordonnées</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="fullName" className={labelClass}>Nom complet</label>
              <input id="fullName" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} disabled={isProcessing} className={inputClass} placeholder="Ex. Assane Ba" />
              {errors.fullName && <p className="mt-1 text-sm font-semibold text-red-600">{errors.fullName}</p>}
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>Téléphone (WhatsApp)</label>
              <input id="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={isProcessing} className={inputClass} placeholder="Ex. 78 123 45 67" />
              {errors.phone && <p className="mt-1 text-sm font-semibold text-red-600">{errors.phone}</p>}
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6">
          <h2 className="text-lg font-black text-neutral-900">2. Livraison ou retrait</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setMode('livraison')} aria-pressed={mode === 'livraison'}
              className={`apple-pressable flex min-h-12 items-center justify-center gap-2 rounded-full border-2 px-3 font-bold ${mode === 'livraison' ? 'border-brand-blue-600 bg-brand-blue-600 text-white' : 'border-neutral-300 bg-white text-neutral-900'}`}>
              <Truck className="h-5 w-5" aria-hidden /> Livraison
            </button>
            <button type="button" onClick={() => setMode('retrait')} aria-pressed={mode === 'retrait'}
              className={`apple-pressable flex min-h-12 items-center justify-center gap-2 rounded-full border-2 px-3 font-bold ${mode === 'retrait' ? 'border-brand-blue-600 bg-brand-blue-600 text-white' : 'border-neutral-300 bg-white text-neutral-900'}`}>
              <Store className="h-5 w-5" aria-hidden /> Retrait
            </button>
          </div>
          {mode === 'retrait' ? (
            <p className="mt-3 text-sm text-neutral-600">Retrait à Tivaouane Peulh (Rufisque, Dakar). On te confirme sur WhatsApp quand ta commande est prête. Retrait gratuit.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="region" className={labelClass}>Région</label>
                <input id="region" value={region} onChange={(e) => setRegion(e.target.value)} disabled={isProcessing} className={inputClass} placeholder="Ex. Dakar" />
                {errors.region && <p className="mt-1 text-sm font-semibold text-red-600">{errors.region}</p>}
              </div>
              <div>
                <label htmlFor="ville" className={labelClass}>Ville</label>
                <input id="ville" value={ville} onChange={(e) => setVille(e.target.value)} disabled={isProcessing} className={inputClass} placeholder="Ex. Rufisque" />
                {errors.ville && <p className="mt-1 text-sm font-semibold text-red-600">{errors.ville}</p>}
              </div>
              <div>
                <label htmlFor="quartier" className={labelClass}>Quartier</label>
                <input id="quartier" value={quartier} onChange={(e) => setQuartier(e.target.value)} disabled={isProcessing} className={inputClass} placeholder="Ex. Tivaouane Peulh" />
                {errors.quartier && <p className="mt-1 text-sm font-semibold text-red-600">{errors.quartier}</p>}
              </div>
              <div>
                <label htmlFor="adresse" className={labelClass}>Adresse précise</label>
                <input id="adresse" autoComplete="street-address" value={adresse} onChange={(e) => setAdresse(e.target.value)} disabled={isProcessing} className={inputClass} placeholder="Rue, repère, maison…" />
                {errors.adresse && <p className="mt-1 text-sm font-semibold text-red-600">{errors.adresse}</p>}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6">
          <h2 className="text-lg font-black text-neutral-900">3. Paiement</h2>
          <div className="mt-4 space-y-3">
            {payOptions.filter((o) => o.show).map((o) => (
              <button key={o.value} type="button" onClick={() => setPay(o.value)} aria-pressed={pay === o.value}
                className={`flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 p-4 text-left ${pay === o.value ? 'border-brand-green-600 bg-brand-green-50' : 'border-neutral-200 bg-white'}`}>
                {o.value === 'wave' && <WaveLogo className="h-10 w-10 shrink-0" />}
                <span>
                  <span className="block font-bold text-neutral-900">{o.label}</span>
                  <span className="block text-sm text-neutral-600">{o.hint}</span>
                </span>
              </button>
            ))}
          </div>
          {pay === 'wave' && (
            <div className="mt-3 rounded-2xl bg-brand-blue-50 p-4 text-sm leading-relaxed text-neutral-700">
              <p className="font-black text-neutral-950">Comment payer avec Wave</p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5">
                <li>Touche « Confirmer la commande » : ta commande est enregistrée et le lien de paiement Wave marchand <strong>Sonko Shop</strong> s’ouvre avec le total <strong>{fmt(grandTotal)}</strong>.</li>
                <li>Vérifie que le bénéficiaire affiché par Wave est bien <strong>Sonko Shop</strong>, puis paie le montant exact.</li>
                <li>Reviens sur la page de confirmation et envoie la confirmation sur WhatsApp avec ton numéro de commande.</li>
              </ol>
              <p className="mt-2">
                Ta commande est préparée dès que l’argent est reçu dans notre Wave Business.
                Une capture d’écran seule ne confirme pas le paiement : c’est notre vérification dans Wave Business qui confirme.
              </p>
              {settings?.wavePaymentUrl ? (
                <p className="mt-2 break-all">
                  Lien marchand utilisé :{' '}
                  <a href={settings.wavePaymentUrl} target="_blank" rel="noreferrer" className="font-bold text-brand-blue-600 underline">
                    {settings.wavePaymentUrl}
                  </a>
                </p>
              ) : (
                <p className="mt-2 font-semibold">
                  Si le lien Wave ne s’ouvre pas, confirme ta commande puis écris-nous sur WhatsApp au 78 759 65 18 : on t’enverra le lien marchand Sonko Shop.
                </p>
              )}
            </div>
          )}
          {pay === 'cod' && mode === 'livraison' && (
            <p className="mt-3 rounded-2xl bg-brand-green-50 p-4 text-sm leading-relaxed text-neutral-700">
              <strong className="text-neutral-950">Paiement à la livraison :</strong> prépare{' '}
              <strong>{fmt(grandTotal)}</strong> en espèces et paie le livreur quand tu reçois ta commande.
              On te confirme d’abord le jour et le moment de la livraison sur WhatsApp.
            </p>
          )}
          {pay === 'pickup' && mode === 'retrait' && (
            <p className="mt-3 rounded-2xl bg-brand-green-50 p-4 text-sm leading-relaxed text-neutral-700">
              <strong className="text-neutral-950">Paiement au retrait :</strong> paie{' '}
              <strong>{fmt(grandTotal)}</strong> en espèces à la boutique quand ta commande est prête,
              ou choisis Wave pour payer avant le retrait. On te prévient sur WhatsApp dès qu’elle est prête.
            </p>
          )}
        </section>

        <section className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6" aria-label="Récapitulatif">
          <h2 className="text-lg font-black text-neutral-900">Récapitulatif</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {cartItems.map((item, idx) => (
              <li key={`${item.id}-${item.selectedSize || ''}-${idx}`} className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="font-semibold text-neutral-900">{item.name}</span> x{item.quantity}
                  {item.selectedSize && <span className="block text-neutral-600">Taille : {item.selectedSize}</span>}
                  {item.customization && <span className="block text-neutral-600">Flocage : {item.customization.name}, {item.customization.number}</span>}
                </span>
                <span className="shrink-0 font-semibold text-neutral-900">{fmt((item.priceInCart + (item.customizationCost || 0)) * item.quantity)}</span>
              </li>
            ))}
          </ul>
          {missingSize.length > 0 && (
            <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">
              Il manque la taille pour : {missingSize.map((i) => i.name).join(', ')}. Choisis-la depuis la fiche du produit avant de commander.
            </p>
          )}
          <div className="mt-4 space-y-1 border-t border-neutral-200 pt-3 text-sm">
            <p className="flex justify-between"><span className="text-neutral-600">Sous-total</span><span className="font-semibold">{fmt(subtotal)}</span></p>
            <p className="flex justify-between">
              <span className="text-neutral-600">Livraison{mode === 'retrait' ? ' (retrait)' : ''}</span>
              <span className="font-semibold">{shippingCost > 0 ? fmt(shippingCost) : 'Offerte'}</span>
            </p>
            {mode === 'livraison' && shippingCost > 0 && (
              <p className="text-neutral-600">Livraison offerte dès {fmt(FREE_SHIPPING_THRESHOLD)} d’achat.</p>
            )}
            <p className="flex justify-between text-lg font-black text-neutral-900"><span>Total</span><span>{fmt(grandTotal)}</span></p>
          </div>
        </section>

        <button type="submit" disabled={isProcessing}
          className="apple-pressable flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-green-600 px-6 text-base font-bold text-white disabled:opacity-60">
          {isProcessing && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
          {isProcessing ? 'Envoi de la commande…' : `Confirmer la commande — ${fmt(grandTotal)}`}
        </button>
        <p className="text-center text-sm text-neutral-600">
          En confirmant, ta commande est enregistrée et la boutique est prévenue sur WhatsApp.
        </p>
      </form>
    </div>
  );
}
