import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Contact — Sonko Shop', description: 'Contacte Sonko Shop sur WhatsApp : 78 759 65 18 et 78 451 36 33. Boutique à Tivaouane Peulh, Rufisque, Dakar.', alternates: { canonical: '/contact' } };

export default function ContactPage() {
  return (
    <InfoPage title="Contact" intro="Le plus rapide : WhatsApp. Écris-nous, on te répond directement.">
      <section>
        <h2>WhatsApp boutique</h2>
        <p><a className="font-bold text-brand-blue-600" href="https://wa.me/221787596518" target="_blank" rel="noreferrer">78 759 65 18</a> — commandes et questions sur les produits.</p>
        <p><a className="font-bold text-brand-blue-600" href="https://wa.me/221784513633" target="_blank" rel="noreferrer">78 451 36 33</a> — confirmation et suivi de commande.</p>
      </section>
      <section>
        <h2>Boutique</h2>
        <p>Tivaouane Peulh, Rufisque, Dakar, Sénégal. Pour un retrait, commande d’abord sur le site : on te prévient sur WhatsApp quand ta commande est prête.</p>
      </section>
      <section>
        <h2>Horaires</h2>
        <p>Ouvert tous les jours de 10h à 23h.</p>
      </section>
      <section>
        <h2>Suivi de commande</h2>
        <p>Avec ton numéro de commande et ton téléphone, sur la page <a className="font-bold text-brand-blue-600" href="/suivi">Suivi de commande</a>.</p>
      </section>
    </InfoPage>
  );
}
