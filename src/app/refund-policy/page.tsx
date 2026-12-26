import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy | Ajeeb.lol',
  description:
    'Transparent refund, cancellation, and dispute timelines for Ajeeb+ Pass, digital power-ups, billboard takeovers, and paid tasks on Ajeeb.lol.',
};

export default function RefundPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="kb-card p-6 sm:p-8 bg-surface space-y-5 text-sm leading-relaxed">
        <span className="kb-pill bg-acid text-[#0f0f0f]">Payments &amp; Compliance</span>
        <h1 className="font-display font-black text-3xl sm:text-4xl">
          Refund &amp; Cancellation Policy
        </h1>
        <p className="text-muted font-mono text-xs">
          Effective Date: December 2026 · Applicable to all INR and international purchases on Ajeeb.lol
        </p>

        <section className="space-y-2">
          <h2 className="font-display font-black text-lg">1. Digital Memberships &amp; Instant Power-Ups</h2>
          <p>
            Purchases of <strong>Ajeeb+ Chaos Pass</strong>, themed <strong>Dive Packs</strong>,{' '}
            <strong>Streak Freezes</strong>, <strong>Golden VIP Wall Stickers</strong>,{' '}
            <strong>Hot Drop Boosts</strong>, and <strong>24h Homepage Billboard Takeovers</strong> are
            delivered immediately upon payment confirmation.
          </p>
          <p>
            If a technical error prevents delivery, or if you were charged multiple times due to a duplicate
            transaction, contact us within <strong>7 days</strong> of the charge for a full refund.
            Monthly memberships can be cancelled anytime before the next billing cycle to prevent future charges.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-black text-lg">2. Paid Marketplace Tasks &amp; Cancellations</h2>
          <p>
            Task creators may cancel an unassigned task at any time. Once an applicant is accepted and payment
            is recorded via verified payment provider webhooks, cancellations or disputes are reviewed by our
            moderation team based on task completion evidence. Platform commission fees are clearly disclosed
            before checkout. Ajeeb does not claim or operate regulated escrow accounts.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-black text-lg">3. Refund Processing Timeline</h2>
          <p>
            Approved refunds are initiated directly through our payment partner (Razorpay / Stripe) back to
            the original payment method (UPI, card, netbanking, or wallet). Once initiated, refunds typically
            reflect in your bank or card statement within <strong>5 to 7 business days</strong>, depending on
            your bank&apos;s processing schedule.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display font-black text-lg">4. How to Request a Refund</h2>
          <p>
            Email <a href="mailto:support@ajeeb.lol" className="underline font-bold">support@ajeeb.lol</a>{' '}
            with your registered email, transaction/order ID, and reason, or visit our{' '}
            <Link href="/contact" className="underline font-bold">
              Contact &amp; Support
            </Link>{' '}
            page. We respond to all billing requests within 24–48 business hours.
          </p>
        </section>
      </div>
    </div>
  );
}
