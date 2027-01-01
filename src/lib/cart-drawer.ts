// Ouverture du panier latéral après ajout, par événement simple.
// Aucune animation d'envol (détail 1 retiré à la demande de Lélé).
export const OPEN_CART_DRAWER_EVENT = 'sonko:open-cart-drawer';

export function openCartDrawer() {
  window.dispatchEvent(new CustomEvent(OPEN_CART_DRAWER_EVENT));
}
