import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Questions fréquentes — Sonko Shop', description: 'Commande sans compte, tailles, paiement Wave, livraison offerte dès 50 000 FCFA, suivi et retours chez Sonko Shop.', alternates: { canonical: '/faq' } };

export default function FaqPage() {
  return (
    <InfoPage title="Questions fréquentes">
      <section>
        <h2>Faut-il créer un compte pour commander ?</h2>
        <p>Non. Tu donnes seulement ton nom, ton téléphone et, en livraison, ton adresse. On confirme avec toi sur WhatsApp.</p>
      </section>
      <section>
        <h2>Quels sont les horaires de la boutique ?</h2>
        <p>La boutique est ouverte tous les jours de 10h à 23h. Tu peux commander sur le site à tout moment, on confirme avec toi sur WhatsApp pendant les horaires d’ouverture.</p>
      </section>
      <section>
        <h2>Comment choisir ma taille ?</h2>
        <p>Sur la fiche du produit, touche ta taille avant d’ajouter au panier. Si un produit a des tailles, le bouton de la liste t’envoie d’abord choisir la taille : on ne devine jamais à ta place.</p>
      </section>
      <section>
        <h2>Comment payer ?</h2>
        <p>Par Wave, à la livraison, ou au retrait à la boutique. Pour Wave, ta commande part dès que le paiement est reçu dans notre Wave Business ; confirme ensuite sur WhatsApp avec ton numéro de commande.</p>
      </section>
      <section>
        <h2>Combien coûte la livraison ?</h2>
        <p>1 000 FCFA, et elle est offerte dès 50 000 FCFA d’achat. Le retrait à Tivaouane Peulh est gratuit.</p>
      </section>
      <section>
        <h2>Comment suivre ma commande ?</h2>
        <p>Sur la page <a className="font-bold text-brand-blue-600" href="/suivi">Suivi de commande</a>, avec ton numéro de commande complet et ton téléphone. Tu peux aussi nous écrire sur WhatsApp au 78 759 65 18.</p>
      </section>
      <section>
        <h2>Et si la taille ne convient pas ?</h2>
        <p>Écris-nous sur WhatsApp dans les 7 jours après réception, avec ton numéro de commande. Voir la page <a className="font-bold text-brand-blue-600" href="/politique-de-retour">Retours et échanges</a>.</p>
      </section>
    </InfoPage>
  );
}
