import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of Service (18+)' };

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="kb-card p-8 bg-surface space-y-4 text-sm leading-relaxed">
        <h1 className="font-display font-black text-4xl mb-2">Terms of Service</h1>
        <p><strong>Eligibility:</strong> You must be at least 18 years old to create an account or participate in Ajeeb (ajeeb.lol).</p>
        <p><strong>7-Day Content Lifecycle:</strong> Public tasks remain discoverable for a maximum of seven (7) days before rotating out of the live feed.</p>
        <p><strong>Direct-to-Brand Purchases:</strong> All paid features on Ajeeb.lol (Ajeeb+ Chaos Pass, Dive Packs, Streak Freezes, Golden VIP Wall Stickers, Hot Drop Boosts, and 24h Homepage Billboard Takeovers) are direct digital purchases billed by Ajeeb.lol. Community challenges are free to join for XP and reputation — Ajeeb does not pay cash rewards to users or operate peer-to-peer escrow.</p>
        <p><strong>Consent & Conduct:</strong> Users are solely responsible for ensuring tasks and mutually agreed meetups comply with local laws and explicit consent.</p>
      </div>
    </div>
  );
}
