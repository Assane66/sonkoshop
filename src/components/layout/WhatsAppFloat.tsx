'use client';

import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';

// Même numéro public que les pages contact et checkout existantes.
const WHATSAPP_NUMBER = '221787596518';

export default function WhatsAppFloat() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;
  // Masqué sur la fiche produit : un élément fixe de moins au scroll.
  if (pathname?.startsWith('/products/')) return null;

  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Bonjour Sonko Shop, je veux des informations sur un produit.',
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Discuter avec Sonko Shop sur WhatsApp"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 z-40 flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-[#25D366] p-2.5 font-semibold text-white sm:right-5 sm:px-4 sm:py-3 md:bottom-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <MessageCircle className="h-4 w-4 sm:h-5 sm:w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
