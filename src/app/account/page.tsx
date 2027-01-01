
'use client';

import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function AccountPage() {
  const { userData, loading } = useAuth();

  if (loading) {
    return (
      <div className="page-immersive flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-brand-blue-600" />
      </div>
    );
  }

  if (!userData) {
    return (
      <Card className="glass-card page-immersive">
        <CardHeader>
          <CardTitle className="font-black tracking-tight">Erreur</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Impossible de charger les informations du compte.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="page-immersive space-y-6">
       <div className="immersive-hero-band px-6 py-8 sm:px-8 sm:py-10">
        <p aria-hidden className="text-outline pointer-events-none absolute -right-2 top-1 select-none text-6xl font-black leading-none tracking-tighter sm:text-7xl">
          COMPTE
        </p>
        <div className="relative">
          <p className="band-kicker">Mon compte</p>
          <h1 className="mt-3 break-words text-3xl font-black tracking-tight sm:text-4xl">Bienvenue, {userData.fullName} !</h1>
          <p className="mt-2 max-w-xl text-white/70">
            C&apos;est votre espace personnel. Gérez vos informations et commandes ici.
          </p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <p className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
              <span className="block text-xs font-bold uppercase tracking-widest text-white/60">Email :</span>
              <span className="mt-0.5 block break-all font-semibold">{userData.email}</span>
            </p>
            <p className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
              <span className="block text-xs font-bold uppercase tracking-widest text-white/60">Téléphone :</span>
              <span className="mt-0.5 block font-semibold">{userData.phone || 'Non renseigné'}</span>
            </p>
            <p className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
              <span className="block text-xs font-bold uppercase tracking-widest text-white/60">Adresse :</span>
              <span className="mt-0.5 block font-semibold">{userData.address || 'Non renseignée'}</span>
            </p>
            <p className="rounded-2xl bg-white/10 px-4 py-3 backdrop-blur">
              <span className="block text-xs font-bold uppercase tracking-widest text-white/60">Rôle :</span>
              <span className="mt-1.5 inline-flex rounded-full bg-brand-blue-600 px-2.5 py-0.5 text-xs font-bold text-white">
                {userData.role === 'admin' ? 'Administrateur' : 'Client'}
              </span>
            </p>
          </div>
        </div>
       </div>

       <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="glass-card stagger-item">
            <CardHeader>
                <CardTitle className="font-black tracking-tight">Mes Commandes</CardTitle>
                <CardDescription>
                    Consultez l'historique et le statut de vos commandes.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Button asChild className="h-11 rounded-full bg-brand-blue-600 px-6 font-bold text-white hover:bg-brand-blue-500">
                    <Link href="/account/orders">Voir mes commandes</Link>
                </Button>
            </CardContent>
        </Card>
       </div>
    </div>
  );
}
