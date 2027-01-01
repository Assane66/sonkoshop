'use client';

import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';

// Même numéro public que les pages contact et checkout existantes.
const WHATSAPP_NUMBER = '221787596518';

export default function WhatsAppFloat() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;
  // Sur une fiche produit, la barre sticky « Ajouter au panier » occupe
  // le bas mobile : le bouton WhatsApp remonte au-dessus d'elle.
  const onProductPage = pathname?.startsWith('/products/');

  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Bonjour Sonko Shop, je veux des informations sur un produit.',
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Discuter avec Sonko Shop sur WhatsApp"
      className={`fixed right-3 z-40 flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-[#25D366]/95 p-2.5 ${onProductPage ? 'bottom-[calc(10.5rem+env(safe-area-inset-bottom))] md:bottom-[calc(6.5rem+env(safe-area-inset-bottom))] lg:bottom-5' : 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-[max(0.75rem,env(safe-area-inset-bottom))]'} font-semibold text-white shadow-xl transition-transform duration-300 hover:scale-105 active:scale-95 sm:right-5 sm:px-4 sm:py-3`}
    >
      <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
