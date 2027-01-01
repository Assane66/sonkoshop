
import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import WhatsAppFloat from '@/components/layout/WhatsAppFloat';
import BottomNav from '@/components/layout/BottomNav';
import { Toaster } from "@/components/ui/toaster";
import { CartProvider } from '@/context/CartContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import CartDrawer from '@/components/CartDrawer';
import { AuthProvider } from '@/context/AuthContext';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
  display: 'swap',
  preload: true,
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  display: 'swap',
  preload: true,
});

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://sonkoshop.vercel.app';
const defaultTitle = 'Sonko Shop - Vêtements et Équipements Sportifs';
const defaultDescription = 'Ensembles, maillots et mode à Dakar. Livraison estimée demain à Dakar si tu commandes avant 17h, paiement Wave ou à la livraison.';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Thème clair uniquement : empêche le mode sombre forcé des navigateurs
  // (Quetta, Chrome Android) d'inverser le site en fond noir.
  colorScheme: 'light',
  themeColor: '#ffffff',
};

export const metadata: Metadata = {
  title: defaultTitle,
  description: defaultDescription,
  keywords: ['sonko shop', 'maillots de foot', 'chaussures de sport', 'vêtements sénégal', 'boutique en ligne dakar'],
  authors: [{ name: 'Sonko Shop' }],
  metadataBase: new URL(BASE_URL),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: defaultTitle,
    description: defaultDescription,
    url: BASE_URL,
    siteName: 'Sonko Shop',
    images: [
      {
        url: '/og-sonko-shop.png',
        width: 1200,
        height: 630,
        alt: 'Logo de Sonko Shop',
      },
    ],
    locale: 'fr_SN',
    type: 'website',
  },
  icons: {
    icon: [
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  twitter: {
    card: 'summary_large_image',
    title: defaultTitle,
    description: defaultDescription,
    images: ['/og-sonko-shop.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const organizationSchema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "Sonko Shop",
    "url": BASE_URL,
    "logo": `${BASE_URL}/og-sonko-shop.png`,
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+221-78-451-36-33",
      "contactType": "Customer Service"
    }
  };

  return (
    <html lang="fr" style={{ colorScheme: 'light' }}>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen`}>
        <AuthProvider>
          <CartProvider>
           <FavoritesProvider>
            <Header />
            <CartDrawer />
            <main className="flex-grow pb-20 md:pb-0">
              {children}
            </main>
            <Footer />
            <WhatsAppFloat />
            <BottomNav />
            <Toaster />
           </FavoritesProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
