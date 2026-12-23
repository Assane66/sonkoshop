'use client';

import { useState, useEffect, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { FirebaseError } from 'firebase/app';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';

// The actual form logic is moved into this component
function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login, userData, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  useEffect(() => {
    // This effect handles redirection after userData is loaded
    if (!authLoading && userData) {
      if (userData.role === 'admin') {
        router.push('/admin');
      } else {
        const from = searchParams.get('from') || '/account';
        router.push(from);
      }
    }
  }, [userData, authLoading, router, searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const user = await login(email, password);
      if (user) {
        toast({ title: 'Connexion réussie!', description: 'Redirection en cours...' });
        // The useEffect above will handle the redirection once userData is available.
      } else {
         setError('Impossible de récupérer les informations utilisateur.');
         toast({ variant: 'destructive', title: 'Échec de la connexion', description: 'Impossible de récupérer les informations utilisateur.' });
         setIsLoading(false);
      }
    } catch (err: any) {
      let errorMessage = "Une erreur est survenue lors de la connexion.";
      if (err instanceof FirebaseError) {
        if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
          errorMessage = 'Email ou mot de passe incorrect.';
        } else if (err.code === 'auth/invalid-email') {
          errorMessage = "Le format de l'email est invalide.";
        }
      }
      setError(errorMessage);
      toast({ variant: 'destructive', title: 'Échec de la connexion', description: errorMessage });
      setIsLoading(false);
    }
  };

  return (
    <Card className="glass-card w-full max-w-sm">
      <CardHeader className="space-y-2 text-center">
        <p className="text-xs font-extrabold uppercase tracking-[0.35em] text-red-600">Sonko Shop</p>
        <CardTitle className="text-3xl font-black tracking-tight">Connexion</CardTitle>
        <CardDescription>Accédez à votre compte Sonko Shop. Pas de compte ? L'achat reste possible sans compte.</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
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
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Mot de passe</Label>
              <Link
                href="/forgot-password"
                className="inline-flex min-h-11 items-center text-sm font-semibold text-red-600 hover:underline"
              >
                Mot de passe oublié ?
              </Link>
            </div>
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
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-medium text-red-700">{error}</p>}
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
          <Button type="submit" className="h-12 w-full rounded-full bg-red-600 text-base font-bold text-white hover:bg-red-500" disabled={isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Se connecter'}
          </Button>
          <div className="w-full rounded-2xl bg-muted/60 p-3 text-center text-sm text-muted-foreground">
            Pas encore de compte ?{' '}
            <Link href="/register" className="font-bold text-red-600 hover:underline">Créer un compte</Link>
            <span className="block text-xs">Optionnel : tu peux aussi commander sans compte.</span>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}


// The main page component now wraps LoginForm in a Suspense boundary
export default function LoginPage() {
  return (
    <div className="page-immersive flex min-h-screen items-center justify-center bg-neutral-950 bg-[radial-gradient(55%_45%_at_85%_8%,rgba(220,38,38,0.38),transparent_65%),radial-gradient(55%_45%_at_8%_95%,rgba(22,163,74,0.30),transparent_65%)] p-4">
      <Suspense fallback={<Loader2 className="h-10 w-10 animate-spin text-red-500" />}>
        <LoginForm />
      </Suspense>
    </div>
  );
}