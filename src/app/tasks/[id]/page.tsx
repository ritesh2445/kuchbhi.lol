import React from 'react';
import type { Metadata } from 'next';
import { getTaskDetailById } from '@/lib/tasks';
import { isTaskExpired } from '@/lib/lifecycle';
import { getAppBaseUrl } from '@/lib/url';
import { formatMoney } from '@/lib/format';
import { TaskDetailClient } from '@/components/TaskDetailClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const task = await getTaskDetailById(id);
  if (!task) {
    return {
      title: 'Bounty Not Found',
      robots: { index: false, follow: false },
    };
  }
  const baseUrl = getAppBaseUrl();
  const rewardLabel =
    task.taskType === 'paid'
      ? formatMoney(task.rewardAmountMinor, task.currency)
      : 'FREE CHALLENGE';
  const seoTitle = `${rewardLabel}: ${task.title}`;
  const seoDesc = task.description.slice(0, 155);
  const firstImage = task.media[0]?.publicUrl;
  const ogImage = firstImage
    ? firstImage.startsWith('http')
      ? firstImage
      : `${baseUrl}${firstImage}`
    : undefined;

  return {
    title: seoTitle,
    description: seoDesc,
    alternates: { canonical: `/tasks/${id}` },
    robots: isTaskExpired(task.status, task.expiresAt)
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title: seoTitle,
      description: seoDesc,
      type: 'article',
      url: `${baseUrl}/tasks/${id}`,
      ...(ogImage ? { images: [{ url: ogImage, alt: task.title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: seoTitle,
      description: seoDesc,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const task = await getTaskDetailById(id);

  const jsonLd = task
    ? {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: task.title,
        description: task.description,
        url: `${getAppBaseUrl()}/tasks/${id}`,
        areaServed: task.city || task.country,
        offers:
          task.taskType === 'paid'
            ? {
                '@type': 'Offer',
                price: (task.rewardAmountMinor / 100).toFixed(2),
                priceCurrency: task.currency,
                validThrough: task.expiresAt || undefined,
                availability: isTaskExpired(task.status, task.expiresAt)
                  ? 'https://schema.org/OutOfStock'
                  : 'https://schema.org/InStock',
              }
            : undefined,
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      <TaskDetailClient taskId={id} />
    </>
  );
}
