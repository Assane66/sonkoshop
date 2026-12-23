'use client';

import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';

// Même numéro public que les pages contact et checkout existantes.
const WHATSAPP_NUMBER = '221784513633';

export default function WhatsAppFloat() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;

  const href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Bonjour Sonko Shop, je veux des informations sur un produit.',
  )}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Discuter avec Sonko Shop sur WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 font-semibold text-white shadow-xl transition-transform duration-300 hover:scale-105 active:scale-95"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
