
'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { XCircle } from 'lucide-react';
import Link from 'next/link';

export default function CheckoutCancelPage() {
  return (
    <div className="page-immersive relative container mx-auto flex min-h-[calc(100vh-200px)] items-center justify-center px-4 py-12">
      <span aria-hidden className="pointer-events-none absolute left-[12%] top-10 h-40 w-40 rounded-full bg-red-500/20 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute bottom-10 right-[12%] h-40 w-40 rounded-full bg-green-500/20 blur-3xl" />
      <Card className="glass-card relative w-full max-w-lg text-center">
        <CardHeader>
          <div className="relative mx-auto mb-4 w-fit">
            <span aria-hidden className="absolute inset-0 rounded-full bg-red-500/25 blur-xl" />
            <span className="relative flex rounded-full bg-red-100 p-4 ring-8 ring-red-500/10">
              <XCircle className="h-12 w-12 text-red-600" />
            </span>
          </div>
          <CardTitle className="text-3xl font-black tracking-tight text-red-600">Paiement Annulé</CardTitle>
          <CardDescription className="text-muted-foreground text-base pt-2">
            Votre transaction a été annulée ou a échoué. Votre commande n'a pas été finalisée. Vous pouvez essayer de nouveau.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button asChild size="lg" className="h-12 w-full rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500">
            <Link href="/cart">Retour au panier</Link>
          </Button>
          <Button asChild variant="outline" className="h-11 w-full rounded-full font-semibold">
            <Link href="/">Retour à l'accueil</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
