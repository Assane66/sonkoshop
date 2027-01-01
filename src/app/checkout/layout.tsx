import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Commande — Sonko Shop',
  description: 'Finalise ta commande Sonko Shop sans inscription, paiement Wave, à la livraison ou au retrait.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
