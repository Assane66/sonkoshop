
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { FirebaseError } from 'firebase/app';
import { Loader2 } from 'lucide-react';
import { db, getFirebaseAuth } from '@/lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import Link from 'next/link';
import { createUserWithEmailAndPassword } from 'firebase/auth';

export default function RegisterPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    if (phone.trim().length < 9) {
      setError("Le numéro de téléphone doit contenir au moins 9 chiffres.");
      return;
    }

    setIsLoading(true);

    try {
      const auth = getFirebaseAuth();
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Create user document in Firestore
      await setDoc(doc(db, "users", user.uid), {
        uid: user.uid,
        fullName: fullName,
        email: user.email,
        phone: phone,
        address: address,
        role: "customer", // Default role
        createdAt: new Date(),
      });

      toast({ title: 'Compte créé avec succès!', description: 'Redirection vers votre espace personnel.' });
      router.push('/account');

    } catch (err: any) {
      let errorMessage = "Une erreur est survenue lors de l'inscription.";
      if (err instanceof FirebaseError) {
        if (err.code === 'auth/email-already-in-use') {
          errorMessage = 'Cet email est déjà utilisé.';
        } else if (err.code === 'auth/invalid-email') {
          errorMessage = "Le format de l'email est invalide.";
        } else if (err.code === 'auth/weak-password') {
          errorMessage = 'Le mot de passe doit contenir au moins 6 caractères.';
        }
      }
      setError(errorMessage);
      toast({ variant: 'destructive', title: "Échec de l'inscription", description: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="page-immersive flex min-h-screen items-center justify-center bg-neutral-950 bg-[radial-gradient(55%_45%_at_85%_8%,rgba(220,38,38,0.38),transparent_65%),radial-gradient(55%_45%_at_8%_95%,rgba(22,163,74,0.30),transparent_65%)] p-4 py-10">
      <Card className="glass-card w-full max-w-md">
        <CardHeader className="space-y-2 text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.35em] text-red-600">Sonko Shop</p>
          <CardTitle className="text-3xl font-black tracking-tight">Créer un compte</CardTitle>
          <CardDescription>Rejoignez Sonko Shop pour une meilleure expérience.</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nom complet</Label>
              <Input
                id="fullName"
                type="text"
                placeholder="Ex: Assane Ba"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                disabled={isLoading}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Numéro de téléphone</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="Ex: +221781234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                disabled={isLoading}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Adresse</Label>
              <Input
                id="address"
                type="text"
                placeholder="Ex: Cité Keur Gorgui, Villa 22B, Dakar"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
                disabled={isLoading}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="nom@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mot de passe (6 caractères min.)</Label>
              <Input
                id="password"
                type="password"
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="********"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={isLoading}
                className="h-11 rounded-xl"
              />
            </div>
            {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-medium text-red-700">{error}</p>}
          </CardContent>
          <CardFooter className="flex flex-col gap-4">
            <Button type="submit" className="h-12 w-full rounded-full bg-red-600 text-base font-bold text-white hover:bg-red-500" disabled={isLoading}>
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "S'inscrire"}
            </Button>
            <div className="text-sm text-center text-muted-foreground">
              Déjà un compte ? <Link href="/login" className="font-bold text-red-600 hover:underline">Connectez-vous</Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
