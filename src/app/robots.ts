import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL || 'https://sonkoshop.vercel.app').replace(/\/$/, '');

    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [
                    '/admin/*',
                    '/account/*',
                    '/api/*',
                    '/checkout/*',
                    '/cart',
                    '/favoris',
                    '/suivi',
                    '/login',
                    '/register',
                    '/forgot-password',
                ],
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
    };
}
