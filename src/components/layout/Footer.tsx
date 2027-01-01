'use client';

import { Facebook, Instagram } from "lucide-react";
import Link from 'next/link';

const TikTokIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="currentColor"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    {...props}
  >
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-2.43.03-4.83-.95-6.43-2.98-1.59-2.02-2.18-4.72-1.6-7.25.5-2.12 2.03-3.84 3.91-4.96.86-.51 1.76-.84 2.68-1.02.01-1.32-.01-2.65.02-3.97.02-.31.06-.62.12-.92.09-.45.24-.89.43-1.3.18-.4.4-.78.68-1.14.3-.37.64-.72.99-1.03.35-.31.72-.6 1.1-.85.38-.25.78-.47 1.19-.66z" />
  </svg>
);

const linkClass =
  'inline-flex min-h-11 items-center text-sm text-neutral-500 transition-all duration-300 hover:translate-x-1 hover:text-brand-blue-600';

const headingClass =
  'mb-5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.25em] text-neutral-900';

export default function Footer() {
  return (
    <footer className="relative overflow-hidden border-t border-neutral-100 bg-white text-neutral-900">

      <div className="container relative mx-auto px-4 pb-28 pt-14 md:pb-36 md:pt-20">

        {/* Contenu principal */}
        <div className="mb-14 grid grid-cols-1 gap-10 md:grid-cols-4">
          {/* Marque */}
          <div className="md:col-span-1">
            <Link href="/" className="group mb-6 flex items-baseline gap-1" aria-label="Sonko Shop — accueil">
              <span className="text-2xl font-black leading-none tracking-tight text-brand-green-300">SONKO</span>
              <span className="text-2xl font-black leading-none tracking-tight text-brand-blue-300">SHOP</span>
              <span aria-hidden className="ml-0.5 h-2 w-2 self-center rounded-full bg-brand-blue-500 transition-transform duration-300 group-hover:scale-150" />
            </Link>
            <p className="mb-6 max-w-xs text-sm leading-relaxed text-neutral-500">
              Votre destination pour les vêtements et équipements sportifs de qualité premium.
            </p>
            <div className="flex gap-3">
              <Link
                href="https://www.facebook.com/profile.php?id=61556322727649"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition-all duration-300 hover:-translate-y-1 hover:border-brand-blue-600 hover:bg-brand-blue-600"
                aria-label="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </Link>
              <Link
                href="https://www.tiktok.com/@sonkoshop24"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition-all duration-300 hover:-translate-y-1 hover:border-brand-blue-600 hover:bg-brand-blue-600"
                aria-label="TikTok"
              >
                <TikTokIcon className="h-5 w-5" />
              </Link>
              <Link
                href="https://www.instagram.com/sonko24shop/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition-all duration-300 hover:-translate-y-1 hover:border-brand-blue-600 hover:bg-brand-blue-600"
                aria-label="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </Link>
            </div>
          </div>

          {/* Aide */}
          <div>
            <h3 className={headingClass}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-blue-500" />
              Aide
            </h3>
            <ul className="space-y-3">
              <li>
                <Link href="/contact" className={linkClass}>
                  Contactez-nous
                </Link>
              </li>
              <li>
                <Link href="/politique-de-retour" className={linkClass}>
                  Retours et échanges
                </Link>
              </li>
              <li>
                <Link href="/termes-et-conditions" className={linkClass}>
                  Modes de paiement
                </Link>
              </li>
              <li>
                <Link href="/contact" className={linkClass}>
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Boutiques */}
          <div>
            <h3 className={headingClass}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-blue-500" />
              Nos Boutiques
            </h3>
            <ul className="space-y-3">
              <li>
                <Link
                  href="https://maps.app.goo.gl/vb67yYM6BqKWq6jh7"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={linkClass}
                >
                  Tivaouane Peulh
                </Link>
              </li>
              <li>
                <Link href="/about" className={linkClass}>
                  Toutes les boutiques
                </Link>
              </li>
            </ul>
          </div>

          {/* Légal */}
          <div>
            <h3 className={headingClass}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand-blue-500" />
              Légal
            </h3>
            <ul className="space-y-3">
              <li>
                <Link href="/termes-et-conditions" className={linkClass}>
                  Conditions de vente
                </Link>
              </li>
              <li>
                <Link href="/politique-de-retour" className={linkClass}>
                  Mentions légales
                </Link>
              </li>
              <li>
                <Link href="/termes-et-conditions" className={linkClass}>
                  Politique de confidentialité
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Barre du bas */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-neutral-100 pt-8 text-sm text-neutral-900/50 md:flex-row">
          <p>© {new Date().getFullYear()} Sonko Shop. Tous droits réservés.</p>
          <div className="flex gap-6">
            <span>Fait avec ❤️ pour vous</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
