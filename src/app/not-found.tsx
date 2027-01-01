import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container mx-auto max-w-lg px-4 py-16 text-center">
      <p className="text-6xl font-black text-brand-blue-600">404</p>
      <h1 className="mt-3 text-2xl font-black text-neutral-900">Cette page n’existe pas</h1>
      <p className="mt-2 text-neutral-600">Le lien a peut-être changé. Reviens à l’accueil ou regarde la boutique.</p>
      <Link href="/" className="mt-6 flex min-h-12 items-center justify-center rounded-full bg-brand-green-600 px-6 font-bold text-white">
        Retour à l’accueil
      </Link>
      <Link href="/products" className="mt-3 flex min-h-12 items-center justify-center rounded-full border-2 border-brand-blue-600 px-6 font-bold text-brand-blue-600">
        Voir la boutique
      </Link>
    </div>
  );
}
