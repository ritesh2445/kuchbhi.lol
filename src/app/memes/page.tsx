import React from 'react';
import type { Metadata } from 'next';
import { MemeLabClient } from '@/components/MemeLabClient';

export const metadata: Metadata = {
  title: 'Ajeeb Meme Lab — Viral Gen-Z Meme & Roast Card Studio',
  description:
    'Generate chaotic Gen-Z memes & roast cards in 5 seconds, export 1080x1080 PNGs for TikTok, Reels & X, and post to the Global Meme Wall on Ajeeb.lol.',
  alternates: { canonical: '/memes' },
};

export default function MemesPage() {
  return <MemeLabClient />;
}
