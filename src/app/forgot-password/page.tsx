'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { getFirebaseAuth } from '@/lib/firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { FirebaseError } from 'firebase/app';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setEmailSent(false);

    try {
      const auth = getFirebaseAuth();
      await sendPasswordResetEmail(auth, email);
      setEmailSent(true);
    } catch (err: any) {
      let errorMessage = "Une erreur est survenue. Veuillez réessayer.";
      // Firebase hides "user-not-found" for security. We'll show a generic message.
      // So we only really need to handle invalid-email format.
      if (err instanceof FirebaseError && err.code === 'auth/invalid-email') {
        errorMessage = "Le format de l'email est invalide.";
      }
      toast({ variant: 'destructive', title: 'Échec', description: errorMessage });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="page-immersive flex min-h-screen items-center justify-center bg-neutral-950 bg-[radial-gradient(55%_45%_at_85%_8%,rgba(22,69,115,0.38),transparent_65%),radial-gradient(55%_45%_at_8%_95%,rgba(37,109,7,0.30),transparent_65%)] p-4">
      <Card className="glass-card w-full max-w-sm">
        <CardHeader className="space-y-2 text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.35em] text-brand-blue-600">Sonko Shop</p>
          <CardTitle className="text-3xl font-black tracking-tight">Mot de passe oublié</CardTitle>
          <CardDescription>
            {emailSent
              ? "Vérifiez votre boîte de réception pour les instructions."
              : "Entrez votre email pour recevoir un lien de réinitialisation."}
          </CardDescription>
        </CardHeader>
        {emailSent ? (
          <CardContent className="text-center">
            <span className="relative mx-auto mb-5 flex w-fit">
              <span aria-hidden className="absolute inset-0 rounded-full bg-brand-green-500/25 blur-xl" />
              <span className="relative flex rounded-full bg-brand-green-100 p-4 ring-8 ring-brand-green-500/10">
                <MailCheck className="h-10 w-10 text-brand-green-600" />
              </span>
            </span>
            <p className="text-muted-foreground">
              Si un compte est associé à <strong>{email}</strong>, un email a été envoyé. Pensez à vérifier votre dossier de courrier indésirable.
            </p>
          </CardContent>
        ) : (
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
            </CardContent>
            <CardFooter className="flex flex-col gap-4">
              <Button type="submit" className="h-12 w-full rounded-full bg-brand-blue-600 text-base font-bold text-white hover:bg-brand-blue-500" disabled={isLoading || !email}>
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : 'Envoyer le lien'}
              </Button>
            </CardFooter>
          </form>
        )}
        <CardFooter className="flex flex-col gap-4 border-t pt-6 mt-2">
          <div className="text-sm text-center text-muted-foreground">
            <Link href="/login" className="font-bold text-brand-blue-600 hover:underline">Retour à la page de connexion</Link>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
}
