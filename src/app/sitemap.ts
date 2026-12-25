import type { MetadataRoute } from 'next';
import { queryActiveTasks } from '@/lib/tasks';
import { getAppBaseUrl } from '@/lib/url';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl();
  const staticRoutes = ['', '/explore', '/surprise', '/people', '/safety', '/terms', '/privacy'].map((p) => ({
    url: `${baseUrl}${p}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: p === '' ? 1 : 0.8,
  }));

  try {
    const { tasks } = await queryActiveTasks({ limit: 60 });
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
