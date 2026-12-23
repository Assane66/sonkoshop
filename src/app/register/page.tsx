import { redirect } from 'next/navigation';

// Pas de création de compte client : on commande sans compte.
// L'administration passe par /admin.
export default function RegisterPage() {
  redirect('/');
}
