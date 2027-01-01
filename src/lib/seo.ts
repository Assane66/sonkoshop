export const SITE_URL = (process.env.NEXT_PUBLIC_BASE_URL || 'https://sonkoshop.vercel.app').replace(/\/$/, '');
export const LOCAL_KEYWORDS = ['Sonko Shop','vêtements Dakar','vêtements Rufisque','vêtements Tivaouane Peulh','maillots Sénégal','maillots Dakar','ensembles jogging Sénégal','t-shirts Dakar','sweats Sénégal','pantalons cargo Dakar','boutique vêtements Sénégal','commande WhatsApp Dakar','paiement Wave Sénégal'];
export function absoluteUrl(path = '/') { return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`; }
