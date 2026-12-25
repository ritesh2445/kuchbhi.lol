import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of Service (18+)' };

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="kb-card p-8 bg-surface space-y-4 text-sm leading-relaxed">
        <h1 className="font-display font-black text-4xl mb-2">Terms of Service</h1>
        <p><strong>Eligibility:</strong> You must be at least 18 years old to create an account or participate in KuchBhi (kuchbhi.lol).</p>
        <p><strong>7-Day Content Lifecycle:</strong> Public tasks remain discoverable for a maximum of seven (7) days before rotating out of the live feed.</p>
        <p><strong>Payments & Commission:</strong> Paid tasks record payment status using verified payment provider webhooks with a transparent configurable platform commission. KuchBhi does not claim or operate regulated escrow accounts.</p>
        <p><strong>Consent & Conduct:</strong> Users are solely responsible for ensuring tasks and mutually agreed meetups comply with local laws and explicit consent.</p>
      </div>
    </div>
  );
}
