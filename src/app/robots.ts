import type { MetadataRoute } from 'next';
import { getAppBaseUrl } from '@/lib/url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppBaseUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/explore', '/surprise', '/sponsor', '/people', '/tasks/', '/safety', '/terms', '/privacy'],
        disallow: ['/admin', '/dashboard', '/messages', '/auth/', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
