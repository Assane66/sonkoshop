import Link from 'next/link';
import type { ReactNode } from 'react';

/** Page d'information simple et statique : titre, texte court, liens utiles. */
export default function InfoPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <div className="container mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <h1 className="text-3xl font-black tracking-tight text-neutral-900">{title}</h1>
      {intro && <p className="mt-2 text-neutral-600">{intro}</p>}
      <div className="mt-6 space-y-6 rounded-3xl border border-neutral-200 bg-white p-4 text-neutral-700 sm:p-6 [&_h2]:text-lg [&_h2]:font-black [&_h2]:text-neutral-900 [&_li]:ml-5 [&_li]:list-disc [&_p]:leading-relaxed [&_section]:space-y-2">
        {children}
      </div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Link href="/products" className="flex min-h-12 flex-1 items-center justify-center rounded-full bg-brand-green-600 px-6 font-bold text-white">
          Voir la boutique
        </Link>
        <a href="https://wa.me/221787596518" target="_blank" rel="noreferrer"
          className="flex min-h-12 flex-1 items-center justify-center rounded-full border-2 border-brand-blue-600 px-6 font-bold text-brand-blue-600">
          WhatsApp boutique
        </a>
      </div>
    </div>
  );
}
