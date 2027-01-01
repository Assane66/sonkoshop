import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'À propos — Sonko Shop', description: 'Sonko Shop, boutique de vêtements à Tivaouane Peulh, Rufisque, Dakar. Commande sans compte, livraison ou retrait, paiement Wave.', alternates: { canonical: '/about' } };

export default function AboutPage() {
  return (
    <InfoPage title="À propos de Sonko Shop" intro="Une boutique de vêtements simple et proche de ses clients.">
      <section>
        <h2>Qui sommes-nous ?</h2>
        <p>Sonko Shop vend des t-shirts, ensembles, joggings, pantalons et sweats, avec des prix affichés en FCFA. La boutique est à Tivaouane Peulh, dans la commune de Rufisque, à Dakar.</p>
      </section>
      <section>
        <h2>Comment ça marche ?</h2>
        <ul>
          <li>Tu choisis ton produit et ta taille sur le site, sans créer de compte.</li>
          <li>Tu commandes en livraison ou en retrait à la boutique.</li>
          <li>Tu paies par Wave, à la livraison ou au retrait, selon ton choix.</li>
          <li>On confirme chaque commande avec toi sur WhatsApp avant l’envoi.</li>
        </ul>
      </section>
      <section>
        <h2>Nous joindre</h2>
        <p>WhatsApp boutique : <a className="font-bold text-brand-blue-600" href="https://wa.me/221787596518" target="_blank" rel="noreferrer">78 759 65 18</a> et <a className="font-bold text-brand-blue-600" href="https://wa.me/221784513633" target="_blank" rel="noreferrer">78 451 36 33</a>.</p>
      </section>
    </InfoPage>
  );
}
