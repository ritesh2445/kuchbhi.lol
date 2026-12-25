import React from 'react';
import type { Metadata } from 'next';
import { getTaskDetailById } from '@/lib/tasks';
import { TaskDetailClient } from '@/components/TaskDetailClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const task = await getTaskDetailById(id);
  if (!task) return { title: 'Task Not Found' };
  return {
    title: task.title,
    description: task.description.slice(0, 155),
    openGraph: {
      title: task.title,
      description: task.description.slice(0, 155),
      type: 'article',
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
        areaServed: task.city || task.country,
        offers:
          task.taskType === 'paid'
            ? {
                '@type': 'Offer',
                price: (task.rewardAmountMinor / 100).toFixed(2),
                priceCurrency: task.currency,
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
