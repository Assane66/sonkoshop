'use client';

import { Truck } from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '@/context/CartContext';

// Barre « livraison offerte dès 50 000 FCFA » (décision de Lélé).
// Le calcul réel des frais est dans CartContext.getShippingCost,
// aligné sur le même seuil : à partir de 50 000 FCFA de sous-total,
// les frais passent vraiment à 0 dans le panier et le checkout.
export default function FreeShippingBar({
  subtotal,
  dark = false,
  className = '',
}: {
  subtotal: number;
  dark?: boolean;
  className?: string;
}) {
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const percent = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
  const reached = remaining === 0 && subtotal > 0;

  return (
    <div className={className}>
      <p
        className={`flex items-center gap-2 text-sm font-bold ${
          dark ? 'text-white' : 'text-brand-blue-700'
        }`}
        aria-live="polite"
      >
        <Truck className={`h-4 w-4 shrink-0 ${dark ? 'text-brand-green-400' : 'text-brand-green-600'}`} aria-hidden />
        {reached
          ? 'Livraison offerte !'
          : `Plus que ${remaining.toLocaleString('fr-FR')} FCFA pour la livraison offerte`}
      </p>
      <div
        className={`mt-2 h-2.5 overflow-hidden rounded-full ${dark ? 'bg-white/15' : 'bg-brand-blue-600/10'}`}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progression vers la livraison offerte"
      >
        <div
          className="h-full rounded-full bg-brand-green-600 transition-[width] duration-700 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
