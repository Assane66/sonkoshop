import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Retours et échanges — Sonko Shop', description: 'Retours et échanges Sonko Shop : 7 jours après réception, procédure simple sur WhatsApp avec ton numéro de commande.', alternates: { canonical: '/politique-de-retour' } };

export default function PolitiqueDeRetourPage() {
  return (
    <InfoPage title="Retours et échanges" intro="Un souci de taille ou un défaut ? On règle ça simplement sur WhatsApp.">
      <section>
        <h2>Délai</h2>
        <p>Tu as <strong>7 jours</strong> après réception de ta commande pour demander un échange ou un retour.</p>
      </section>
      <section>
        <h2>Conditions</h2>
        <ul>
          <li>L’article doit être non porté, propre, avec ses étiquettes si elles y étaient.</li>
          <li>Les articles personnalisés (flocage avec ton nom ou ton numéro) ne sont repris qu’en cas de défaut ou d’erreur de la boutique.</li>
          <li>Si le produit reçu n’est pas celui commandé, ou s’il est défectueux, l’échange est à notre charge.</li>
        </ul>
      </section>
      <section>
        <h2>Procédure</h2>
        <ul>
          <li>Écris-nous sur WhatsApp (78 759 65 18 ou 78 451 36 33) avec ton numéro de commande et la raison du retour.</li>
          <li>On convient ensemble de l’échange ou du retour, et de la façon de récupérer l’article.</li>
          <li>Les frais de retour sont à ta charge, sauf défaut du produit ou erreur de la boutique.</li>
        </ul>
      </section>
      <section>
        <h2>Remboursement</h2>
        <p>Après réception et vérification de l’article, le remboursement ou l’échange est fait par le moyen convenu avec toi sur WhatsApp (Wave ou échange direct).</p>
      </section>
    </InfoPage>
  );
}
