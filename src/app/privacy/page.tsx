import React from 'react';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy & Data Retention' };

export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="kb-card p-8 bg-surface space-y-4 text-sm leading-relaxed">
        <h1 className="font-display font-black text-4xl mb-2">Privacy & Data Retention</h1>
        <p><strong>Minimal Data Collection:</strong> We store only what is needed to run accounts, task discovery, messaging, notifications, and payment tracking. Raw card numbers are never stored on KuchBhi.</p>
        <p><strong>7-Day Public vs. Legal Retention:</strong> Our 7-day expiry applies strictly to public task discoverability. User accounts, payment transactions, webhook logs, dispute records, reviews, and security audit logs are retained separately as required for accounting, fraud prevention, and legal compliance.</p>
        <p><strong>Account Deletion:</strong> You can delete your account anytime from Dashboard → Settings. Deletion anonymizes your public profile, email, and active sessions immediately.</p>
      </div>
    </div>
  );
}
