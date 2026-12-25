import React from 'react';
import type { Metadata } from 'next';
import { DiveGameClient } from '@/components/DiveGameClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Ajeeb Dive — Daily Rarity Game & Chaos Bomb',
  description:
    'Type the rarest valid answer to plunge down the Abyss. Daily global prompts, Chaos Bomb party mode, unlockable Chaos Buddies, and spoiler-free Reels scorecards.',
  alternates: { canonical: '/dive' },
  openGraph: {
    title: 'Ajeeb Dive — How Weird Is Your Brain? | Ajeeb.lol',
    description:
      'Daily rarity trivia & Chaos Bomb party mode on Ajeeb.lol. Sink from Surface Normie to One in an Ajeeb (5,000m+).',
    url: '/dive',
  },
};

export default function DivePage() {
  return <DiveGameClient />;
}
