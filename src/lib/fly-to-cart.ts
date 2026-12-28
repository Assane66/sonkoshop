// Envol dans le panier : la photo du produit vole vers l'icône panier
// du header, puis le panier latéral s'ouvre. Déclenché par événement
// pour ne pas toucher à la logique du CartContext existant.
export const OPEN_CART_DRAWER_EVENT = 'sonko:open-cart-drawer';

export function openCartDrawer() {
  window.dispatchEvent(new CustomEvent(OPEN_CART_DRAWER_EVENT));
}

export function flyToCart(imageSrc: string | undefined, sourceEl: HTMLElement | null) {
  const target = document.getElementById('cart-icon-target');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced || !target || !sourceEl || !imageSrc) {
    openCartDrawer();
    return;
  }

  const from = sourceEl.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  // Source hors écran (fiche, bouton sticky) : on part du bouton visible.
  const startTop = Math.min(Math.max(from.top, 8), window.innerHeight - 90);
  const startLeft = Math.min(Math.max(from.left, 8), window.innerWidth - 90);
  const size = Math.min(Math.max(from.width, 56), 120);

  const img = document.createElement('img');
  img.src = imageSrc;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.style.cssText = [
    'position:fixed',
    'z-index:120',
    'pointer-events:none',
    'object-fit:contain',
    'border-radius:1rem',
    'background:rgba(255,255,255,0.92)',
    'box-shadow:0 18px 40px -12px rgba(22,69,115,0.45)',
    `left:${startLeft}px`,
    `top:${startTop}px`,
    `width:${size}px`,
    `height:${size}px`,
  ].join(';');
  document.body.appendChild(img);

  const dx = to.left + to.width / 2 - (startLeft + size / 2);
  const dy = to.top + to.height / 2 - (startTop + size / 2);

  const animation = img.animate(
    [
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      {
        transform: `translate(${dx * 0.55}px, ${dy - 70}px) scale(0.55)`,
        opacity: 1,
        offset: 0.55,
      },
      { transform: `translate(${dx}px, ${dy}px) scale(0.12)`, opacity: 0.25 },
    ],
    { duration: 680, easing: 'cubic-bezier(.22,1,.36,1)' },
  );

  animation.onfinish = () => {
    img.remove();
    openCartDrawer();
  };
  // Filet de sécurité si l'animation est interrompue.
  window.setTimeout(() => {
    if (img.isConnected) {
      img.remove();
      openCartDrawer();
    }
  }, 900);
}
