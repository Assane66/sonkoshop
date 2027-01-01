'use client';

/**
 * Suivi sans compte : numéro de commande complet + téléphone.
 * La vérification se fait côté serveur (/api/suivi) sans ouvrir la
 * lecture publique des commandes. Si le suivi automatique est
 * indisponible, on le dit franchement et on propose WhatsApp prérempli.
 */
import { useState } from 'react';
import Link from 'next/link';
import { Loader2, MessageCircle } from 'lucide-react';

type TrackedOrder = {
  id: string;
  status: string;
  paymentMethod: string;
  totalAmount: number;
  shippingCost: number;
  shippingAddress: string;
  orderDate: string | null;
  items: { productName: string; quantity: number; selectedSize: string; price: number; customizationCost: number }[];
};

const fmt = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
const inputClass =
  'min-h-12 w-full rounded-xl border border-neutral-300 bg-white px-3 text-base text-neutral-900 outline-none focus:border-brand-blue-600';

export default function SuiviPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const whatsappUrl = `https://wa.me/221784513633?text=${encodeURIComponent(
    `Bonjour Sonko Shop, je veux suivre ma commande.${orderNumber.trim() ? ` Numéro : ${orderNumber.trim()}.` : ''}${phone.trim() ? ` Téléphone : ${phone.trim()}.` : ''}`,
  )}`;

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setOrder(null);
    setMessage(null);
    try {
      const res = await fetch('/api/suivi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: orderNumber.trim(), phone: phone.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.order) {
        setOrder(data.order as TrackedOrder);
      } else if (res.status === 404) {
        setMessage('Commande introuvable avec ce numéro et ce téléphone. Vérifie le numéro complet copié à la confirmation, et le téléphone donné à la commande.');
      } else if (res.status === 429) {
        setMessage('Trop de tentatives. Réessaie dans quelques minutes, ou écris-nous sur WhatsApp.');
      } else if (res.status === 400) {
        setMessage('Écris le numéro de commande complet et ton téléphone (9 chiffres).');
      } else {
        setMessage('Le suivi automatique est momentanément indisponible. Écris-nous sur WhatsApp avec ton numéro de commande, on te répond directement.');
      }
    } catch {
      setMessage('Connexion impossible pour le moment. Écris-nous sur WhatsApp avec ton numéro de commande.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto max-w-lg px-4 py-6 sm:py-10">
      <h1 className="text-3xl font-black tracking-tight text-neutral-900">Suivre ma commande</h1>
      <p className="mt-1 text-neutral-600">
        Sans compte : écris ton numéro de commande complet (celui copié à la confirmation) et le téléphone donné à la commande.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-4 rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6">
        <div>
          <label htmlFor="orderNumber" className="mb-1 block text-sm font-bold text-neutral-900">Numéro de commande</label>
          <input id="orderNumber" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className={inputClass} placeholder="Colle ton numéro de commande" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-sm font-bold text-neutral-900">Téléphone de la commande</label>
          <input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="Ex. 78 123 45 67" autoComplete="tel" />
        </div>
        <button type="submit" disabled={loading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand-blue-600 px-6 font-bold text-white disabled:opacity-60">
          {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
          {loading ? 'Recherche…' : 'Voir le statut'}
        </button>
      </form>

      {message && (
        <p className="mt-4 rounded-2xl bg-brand-blue-50 p-4 text-sm font-semibold text-neutral-800">{message}</p>
      )}

      {order && (
        <section className="mt-4 rounded-3xl border border-neutral-200 bg-white p-4 sm:p-6" aria-label="Statut de la commande">
          <p className="text-sm font-bold text-neutral-600">Statut</p>
          <p className="mt-1 text-2xl font-black text-brand-green-700">{order.status}</p>
          {order.orderDate && (
            <p className="mt-1 text-sm text-neutral-600">
              Commande du {new Date(order.orderDate).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
            </p>
          )}
          <ul className="mt-4 space-y-1 text-sm text-neutral-700">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="min-w-0">{item.productName} x{item.quantity}{item.selectedSize ? ` (taille ${item.selectedSize})` : ''}</span>
                <span className="shrink-0 font-semibold">{fmt((item.price + item.customizationCost) * item.quantity)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-3"><span>Livraison</span><span className="font-semibold">{order.shippingCost ? fmt(order.shippingCost) : 'Offerte'}</span></li>
            <li className="flex justify-between gap-3 text-base font-black text-neutral-900"><span>Total</span><span>{fmt(order.totalAmount)}</span></li>
          </ul>
          {order.shippingAddress && <p className="mt-3 text-sm text-neutral-600">{order.shippingAddress}</p>}
          {order.status === 'En attente de paiement Wave' && (
            <p className="mt-3 rounded-2xl bg-brand-blue-50 p-3 text-sm text-neutral-700">
              Ta commande attend la confirmation du paiement Wave reçu dans notre Wave Business. Si tu as déjà payé, envoie la confirmation sur WhatsApp avec ton numéro de commande.
            </p>
          )}
        </section>
      )}

      <a href={whatsappUrl} target="_blank" rel="noreferrer"
        className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-green-600 px-6 font-bold text-white">
        <MessageCircle className="h-5 w-5" aria-hidden /> Suivi sur WhatsApp
      </a>
      <p className="mt-3 text-center text-sm text-neutral-600">
        Tu n’as pas ton numéro ? <Link href="/contact" className="font-bold text-brand-blue-600">Contacte la boutique</Link> avec ton nom et ton téléphone.
      </p>
    </div>
  );
}
