import type { MetadataRoute } from 'next';
import { queryActiveTasks } from '@/lib/tasks';
import { getAppBaseUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl();
  const staticRoutes = [
    { path: '', priority: 1, changeFrequency: 'daily' as const },
    { path: '/explore', priority: 0.9, changeFrequency: 'hourly' as const },
    { path: '/dive', priority: 0.95, changeFrequency: 'daily' as const },
    { path: '/memes', priority: 0.95, changeFrequency: 'hourly' as const },
    { path: '/thrift', priority: 0.95, changeFrequency: 'hourly' as const },
    { path: '/ask', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/surprise', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/sponsor', priority: 0.85, changeFrequency: 'weekly' as const },
    { path: '/people', priority: 0.4, changeFrequency: 'daily' as const },
    { path: '/safety', priority: 0.5, changeFrequency: 'monthly' as const },
    { path: '/terms', priority: 0.4, changeFrequency: 'monthly' as const },
    { path: '/privacy', priority: 0.4, changeFrequency: 'monthly' as const },
    { path: '/refund-policy', priority: 0.4, changeFrequency: 'monthly' as const },
    { path: '/contact', priority: 0.5, changeFrequency: 'monthly' as const },
  ].map((entry) => ({
    url: `${baseUrl}${entry.path}`,
    lastModified: new Date(),
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  try {
    const { tasks } = await queryActiveTasks({ limit: 100 });
    const taskRoutes = tasks.map((t) => ({
      url: `${baseUrl}/tasks/${t.id}`,
      lastModified: t.publishedAt ? new Date(t.publishedAt) : new Date(),
      changeFrequency: 'hourly' as const,
      priority: 0.7,
    }));
    return [...staticRoutes, ...taskRoutes];
  } catch {
    return staticRoutes;
  }
}
