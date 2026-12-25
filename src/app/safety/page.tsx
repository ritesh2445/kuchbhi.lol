import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Safety & Moderation Policy' };

export default function SafetyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <div className="kb-card p-8 bg-surface space-y-4">
        <span className="kb-pill bg-coral text-white">Adults 18+ Only</span>
        <h1 className="font-display font-black text-4xl">Safety & Moderation Policy</h1>
        <p className="text-sm leading-relaxed">
          KuchBhi exists for weird, fun, useful, and creative experiences between consenting adults. To keep the playground awesome, the following are strictly prohibited:
        </p>
        <ul className="list-disc pl-6 space-y-2 text-sm">
          <li>Illegal activities, controlled substances, weapons, fraud, or stolen data.</li>
          <li>Harassment, hate speech, doxxing, coercion, blackmail, or stalking.</li>
          <li>Dangerous physical challenges or self-harm encouragement.</li>
          <li>Non-consensual photography, recording, romantic pursuit, or exploitation.</li>
          <li>Spam, scam payment redirects, or impersonation.</li>
        </ul>
        <p className="text-sm text-muted">
          Dating & Meetup tasks require explicit opt-in and mutual consent before meeting. Always choose daylight public venues for first-time in-person quests.
        </p>
      </div>
    </div>
  );
}
