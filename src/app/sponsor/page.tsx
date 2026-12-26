import React from 'react';
import type { Metadata } from 'next';
import { SponsorStoreClient } from '@/components/SponsorStoreClient';

export const metadata: Metadata = {
  title: 'Ajeeb+ Pass, Dive Packs & Hot Drop Boosts',
  description:
    'Unlock Ajeeb+ Pass (₹199/mo or $4.99/mo), Themed Dive Packs, Streak Freezes, Hot Drop Pins, or 24h Billboard Takeovers on Ajeeb.lol.',
  alternates: { canonical: '/sponsor' },
  openGraph: {
    title: 'Ajeeb+ Pass, Boosts & Sponsored Drops | Ajeeb.lol',
    description:
      'Power up your chaos with Ajeeb+ Pass, Dive Packs, Hot Drop boosts, and sponsored brand challenges.',
    url: '/sponsor',
  },
};

export default function SponsorPage() {
  return <SponsorStoreClient />;
}
