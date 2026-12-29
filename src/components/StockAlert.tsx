'use client';

import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Alerte retour en stock, voie WhatsApp : les règles Firestore actuelles
// refusent toute collection non prévue (pas de collection publique
// lisible), donc la demande part en message WhatsApp prérempli vers
// Sonko Shop, que Lélé voit directement. Aucune donnée stockée sur le site.
const WHATSAPP_NUMBER = '221787596518';

export default function StockAlert({
  productName,
  stock,
}: {
  productName: string;
  stock: number;
}) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');

  const outOfStock = stock <= 0;
  const lowStock = stock > 0 && stock <= 2;

  const submit = () => {
    const digits = phone.replace(/\D/g, '').replace(/^221/, '');
    if (!/^(70|75|76|77|78)\d{7}$/.test(digits)) {
      setError('Numéro invalide. Exemple : 77 123 45 67.');
      return;
    }
    setError('');
    const message = outOfStock
      ? `Bonjour Sonko Shop ! Prévenez-moi quand « ${productName} » sera de retour en stock. Mon numéro : ${phone.trim()}`
      : `Bonjour Sonko Shop ! Je suis intéressé par « ${productName} ». Prévenez-moi s'il risque d'être en rupture. Mon numéro : ${phone.trim()}`;
    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  return (
    <div className="rounded-2xl border border-brand-blue-600/20 bg-brand-blue-50 px-4 py-3.5">
      <p className="text-sm font-bold text-brand-blue-700">
        {outOfStock
          ? 'Ce produit est en rupture de stock.'
          : lowStock
            ? `Plus que ${stock} en stock, ça part vite !`
            : 'Vous le voulez plus tard ?'}
      </p>
      {!open ? (
        <Button
          type="button"
          variant="outline"
          className="mt-2.5 h-11 rounded-full border-brand-blue-600/40 bg-white font-bold text-brand-blue-600 hover:bg-brand-blue-600/5"
          onClick={() => setOpen(true)}
        >
          <BellRing className="mr-2 h-4 w-4" />
          Prévenez-moi
        </Button>
      ) : (
        <div className="mt-3 space-y-2.5">
          <Label htmlFor="stock-alert-phone" className="text-sm font-semibold">
            Votre numéro WhatsApp
          </Label>
          <Input
            id="stock-alert-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="77 123 45 67"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-12 rounded-xl bg-white text-base"
          />
          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
          <Button
            type="button"
            className="h-12 w-full rounded-full bg-brand-green-600 font-bold text-white hover:bg-brand-green-500"
            onClick={submit}
          >
            M'alerter sur WhatsApp
          </Button>
        </div>
      )}
    </div>
  );
}
