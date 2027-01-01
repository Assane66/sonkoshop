import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://sonkoshop.vercel.app';

    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [
                    '/admin/*',
                    '/account/*',
                    '/api/*',
                    '/checkout/success/*',
                ],
            },
        ],
        sitemap: `${baseUrl}/sitemap.xml`,
    };
}
