
import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import WhatsAppFloat from '@/components/layout/WhatsAppFloat';
import { Toaster } from "@/components/ui/toaster";
import { CartProvider } from '@/context/CartContext';
import { AuthProvider } from '@/context/AuthContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import BottomNav from '@/components/layout/BottomNav';
import { SITE_URL, LOCAL_KEYWORDS, absoluteUrl } from '@/lib/seo';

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
  preload: false,
});

const BASE_URL = SITE_URL;
const defaultTitle = 'Sonko Shop — Vêtements, ensembles et maillots à Dakar, Sénégal';
const defaultDescription = 'Sonko Shop à Tivaouane Peulh, Rufisque, Dakar : t-shirts, ensembles, joggings, pantalons, sweats et maillots. Prix en FCFA, commande sans compte, paiement Wave, livraison ou retrait au Sénégal.';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#256D07',
};

export const metadata: Metadata = {
  title: defaultTitle,
  description: defaultDescription,
  keywords: LOCAL_KEYWORDS,
  authors: [{ name: 'Sonko Shop' }],
  metadataBase: new URL(BASE_URL),
  manifest: '/site.webmanifest',
  alternates: { canonical: '/' },
  openGraph: {
    title: defaultTitle,
    description: defaultDescription,
    url: BASE_URL,
    siteName: 'Sonko Shop',
    images: [
      {
        url: '/icon-512.png',
        width: 512,
        height: 512,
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
    card: 'summary',
    title: defaultTitle,
    description: defaultDescription,
    images: ['/icon-512.png'],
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
    "@type": "ClothingStore",
    "name": "Sonko Shop",
    "url": BASE_URL,
    "logo": `${BASE_URL}/icon-512.png`,
    "image": `${BASE_URL}/icon-512.png`,
    "description": defaultDescription,
    "telephone": "+221 78 759 65 18",
    "priceRange": "FCFA",
    "currenciesAccepted": "XOF",
    "paymentAccepted": "Wave, espèces",
    "address": { "@type": "PostalAddress", "addressLocality": "Tivaouane Peulh, Rufisque", "addressRegion": "Dakar", "addressCountry": "SN" },
    "areaServed": ["Tivaouane Peulh", "Rufisque", "Dakar", "Sénégal"],
    "openingHoursSpecification": { "@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], "opens": "10:00", "closes": "23:00" },
    "sameAs": ["https://www.facebook.com/sonkoshop.sn"],
    "contactPoint": [
      { "@type": "ContactPoint", "telephone": "+221 78 759 65 18", "contactType": "sales", "areaServed": "SN", "availableLanguage": ["fr"] },
      { "@type": "ContactPoint", "telephone": "+221 78 451 36 33", "contactType": "customer service", "areaServed": "SN", "availableLanguage": ["fr"] }
    ]
  };
  const websiteSchema = { "@context": "https://schema.org", "@type": "WebSite", "name": "Sonko Shop", "url": BASE_URL, "inLanguage": "fr-SN", "potentialAction": { "@type": "SearchAction", "target": { "@type": "EntryPoint", "urlTemplate": absoluteUrl('/products?q={search_term_string}') }, "query-input": "required name=search_term_string" } };

  return (
    <html lang="fr-SN">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify([organizationSchema, websiteSchema]) }}
        />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased flex flex-col min-h-screen`}>
        <AuthProvider>
          <CartProvider>
            <FavoritesProvider>
              <Header />
              <main className="flex-grow pb-10 md:pb-0">
                {children}
              </main>
              <div className="pb-32 md:pb-0"><Footer /></div>
              <BottomNav />
              <Toaster />
            </FavoritesProvider>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
