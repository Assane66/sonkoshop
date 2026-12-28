// Date de livraison estimée, calculée à l'heure de Dakar :
// commande avant 17h -> livraison estimée demain ; après 17h -> après-demain.
// Promesse honnête affichée sur le site : avant 17h Dakar = demain,
// « estimée » pour rester honnête.
export function estimatedDeliveryLabel(now: Date = new Date()): string {
  const dakar = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Dakar' }));
  const addDays = dakar.getHours() < 17 ? 1 : 2;
  const target = new Date(dakar);
  target.setDate(target.getDate() + addDays);
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(target);
  const when = addDays === 1 ? 'demain' : 'après-demain';
  return `Commandez aujourd'hui, livraison estimée ${when}, ${formatted} à Dakar.`;
}
