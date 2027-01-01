import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Panier — Sonko Shop',
  description: 'Ton panier Sonko Shop : livraison ou retrait, paiement Wave ou à la livraison.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
