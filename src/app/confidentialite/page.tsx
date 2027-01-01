import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Confidentialité — Sonko Shop', description: 'Quelles informations Sonko Shop utilise pour traiter ta commande, et comment demander leur suppression.', alternates: { canonical: '/confidentialite' } };

export default function ConfidentialitePage() {
  return (
    <InfoPage title="Confidentialité" intro="Ce qu’on garde, pourquoi, et comment le faire supprimer.">
      <section>
        <h2>Informations de commande</h2>
        <p>Quand tu commandes sans compte, on enregistre ton nom, ton téléphone, ton adresse de livraison (si tu choisis la livraison) et le détail de ta commande. Ces informations servent uniquement à préparer, livrer et suivre ta commande, et à te confirmer sur WhatsApp.</p>
      </section>
      <section>
        <h2>Ce qu’on ne fait pas</h2>
        <ul>
          <li>On ne vend pas tes informations.</li>
          <li>On ne te demande jamais ton code secret Wave ni ton mot de passe.</li>
          <li>Le suivi de commande demande ton numéro de commande et ton téléphone : tes commandes ne sont pas publiques.</li>
        </ul>
      </section>
      <section>
        <h2>Panier et favoris</h2>
        <p>Ton panier et tes favoris sont gardés dans ton téléphone (stockage local du navigateur), pas sur nos serveurs. Tu peux les effacer en vidant les données du site dans ton navigateur.</p>
      </section>
      <section>
        <h2>Hébergement</h2>
        <p>Le site est hébergé chez Vercel et les commandes sont enregistrées dans Firebase (Google), avec un accès réservé à la boutique.</p>
      </section>
      <section>
        <h2>Suppression</h2>
        <p>Pour demander la suppression des informations d’une commande, écris-nous sur WhatsApp au 78 759 65 18 avec ton numéro de commande et ton téléphone.</p>
      </section>
    </InfoPage>
  );
}
