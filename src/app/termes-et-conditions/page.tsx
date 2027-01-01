import type { Metadata } from 'next';
import InfoPage from '@/components/InfoPage';

export const metadata: Metadata = { title: 'Conditions de vente — Sonko Shop', description: 'Conditions de vente Sonko Shop : prix en FCFA, commande sans compte, Wave, livraison 1 000 FCFA offerte dès 50 000 FCFA, retours 7 jours.', alternates: { canonical: '/termes-et-conditions' } };

export default function TermesPage() {
  return (
    <InfoPage title="Conditions de vente" intro="Les règles simples de la boutique, en français clair.">
      <section>
        <h2>1. Produits et prix</h2>
        <p>Les prix sont affichés en francs CFA (FCFA) sur chaque produit. Les photos montrent le produit vendu ; chaque couleur est un produit séparé. Si un produit est épuisé, c’est indiqué sur sa fiche.</p>
      </section>
      <section>
        <h2>2. Commande</h2>
        <p>La commande se fait sans compte, avec ton nom et ton téléphone. Elle est enregistrée avec un numéro de commande unique, puis confirmée avec toi sur WhatsApp avant l’envoi ou le retrait. Si un produit devient indisponible entre-temps, on te prévient et on te propose un échange ou l’annulation.</p>
      </section>
      <section>
        <h2>3. Paiement</h2>
        <ul>
          <li>Wave : la commande reste « en attente de paiement Wave » jusqu’à ce que l’argent soit reçu dans notre Wave Business. Une capture d’écran seule ne confirme pas le paiement.</li>
          <li>Paiement à la livraison : tu paies quand tu reçois ta commande.</li>
          <li>Paiement au retrait : tu paies en récupérant ta commande.</li>
        </ul>
      </section>
      <section>
        <h2>4. Livraison et retrait</h2>
        <p>Livraison : 1 000 FCFA, offerte dès 50 000 FCFA d’achat. Retrait gratuit à Tivaouane Peulh, Rufisque, Dakar, après confirmation sur WhatsApp que la commande est prête. Le moment de la livraison est convenu avec toi sur WhatsApp.</p>
      </section>
      <section>
        <h2>5. Retours et échanges</h2>
        <p>Tu as 7 jours après réception pour demander un échange ou un retour, selon les conditions de la page <a className="font-bold text-brand-blue-600" href="/politique-de-retour">Retours et échanges</a>. Les articles personnalisés (flocage) ne sont repris qu’en cas de défaut ou d’erreur de la boutique.</p>
      </section>
      <section>
        <h2>6. Contact</h2>
        <p>WhatsApp boutique : 78 759 65 18 et 78 451 36 33. Boutique : Tivaouane Peulh, Rufisque, Dakar, Sénégal.</p>
      </section>
    </InfoPage>
  );
}
