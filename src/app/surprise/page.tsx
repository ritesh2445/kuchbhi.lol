import React from 'react';
import type { Metadata } from 'next';
import { listCategories } from '@/lib/tasks';
import { SurpriseBox } from '@/components/SurpriseBox';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Surprise Me — Random Cash Bounties & Chaos Dares',
  description:
    'Spin the KuchBhi.lol Mystery Box to pull a random paid bounty (₹199+), weird dare, or free challenge. Great for daily Reels & Shorts.',
  alternates: { canonical: '/surprise' },
  openGraph: {
    title: 'Surprise Me — Random Cash Bounties & Chaos Dares | KuchBhi.lol',
    description: 'Spin the mystery box for a live paid gig or wild free challenge.',
    url: '/surprise',
  },
};

export default async function SurprisePage() {
  const categories = await listCategories(false);
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 md:py-16">
      <div className="text-center mb-10">
        <span className="kb-pill bg-acid text-[#0f0f0f] mb-3 -rotate-2">
          KuchBhi Signature Machine
        </span>
        <h1 className="font-display font-black text-4xl sm:text-5xl md:text-6xl tracking-tight mb-3">
          Spin the <span className="text-coral">Surprise</span> Box.
        </h1>
        <p className="text-base md:text-lg text-muted max-w-xl mx-auto">
          Filter by vibe, paid or free, and let fate pick something worth doing. Romantic & meetup activities are never auto-matched — explicit mutual consent always comes first.
        </p>
      </div>
      <SurpriseBox categories={categories.filter((c) => !c.isSensitiveOptIn)} />
    </div>
  );
}
