import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Favoris — Sonko Shop',
  description: 'Tes produits favoris Sonko Shop, gardés sur ton téléphone sans compte.',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
