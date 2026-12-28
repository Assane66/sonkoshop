'use client';

import { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import { estimatedDeliveryLabel } from '@/lib/delivery-date';

// Calculé côté client après montage : la date dépend de l'heure réelle
// du visiteur à Dakar, sans décalage d'hydratation serveur.
export default function DeliveryEstimate({ className = '' }: { className?: string }) {
  const [label, setLabel] = useState('');

  useEffect(() => {
    setLabel(estimatedDeliveryLabel());
  }, []);

  if (!label) return null;
  return (
    <p className={`flex items-start gap-2 text-sm font-semibold text-brand-green-700 ${className}`}>
      <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <span>{label}</span>
    </p>
  );
}
