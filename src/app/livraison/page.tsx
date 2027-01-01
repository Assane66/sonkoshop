import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Livraison et retrait — Sonko Shop', description: 'Livraison 1 000 FCFA, offerte dès 50 000 FCFA d’achat. Retrait gratuit à Tivaouane Peulh, Rufisque, Dakar.', alternates: { canonical: '/livraison' } };

export default function LivraisonPage() {
  return (
    <InfoPage title="Livraison et retrait" intro="Simple et clair, sans frais cachés.">
      <section>
        <h2>Frais de livraison</h2>
        <ul>
          <li>Livraison : 1 000 FCFA.</li>
          <li>Livraison offerte dès 50 000 FCFA d’achat.</li>
          <li>Retrait à la boutique : gratuit.</li>
        </ul>
        <p>Le montant exact est affiché dans ton panier et à la commande, avant de confirmer.</p>
      </section>
      <section>
        <h2>Comment se passe la livraison ?</h2>
        <p>Après ta commande, on te confirme sur WhatsApp l’adresse, le jour et le moment de la livraison avant l’envoi. Garde ton téléphone joignable : c’est le numéro donné à la commande qu’on appelle.</p>
      </section>
      <section>
        <h2>Retrait à la boutique</h2>
        <p>Choisis « Retrait » à la commande. La boutique est à Tivaouane Peulh, Rufisque, Dakar. On te prévient sur WhatsApp dès que ta commande est prête ; tu peux payer au retrait ou par Wave avant.</p>
      </section>
      <section>
        <h2>Paiement Wave</h2>
        <p>Si tu paies par Wave, ta commande est préparée dès que l’argent est reçu dans notre Wave Business. Envoie ensuite la confirmation sur WhatsApp avec ton numéro de commande.</p>
      </section>
    </InfoPage>
  );
}
