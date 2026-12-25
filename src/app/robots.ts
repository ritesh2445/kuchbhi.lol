import type { MetadataRoute } from 'next';
import { getAppBaseUrl } from '@/lib/url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppBaseUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/explore', '/surprise', '/people', '/tasks/', '/safety', '/terms', '/privacy'],
        disallow: ['/admin', '/dashboard', '/messages', '/api/'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
