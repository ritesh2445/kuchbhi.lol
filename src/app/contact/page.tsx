import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Contact & Grievance Support | Ajeeb.lol',
  description:
    'Contact Ajeeb.lol support for billing, refunds, safety reports, brand sponsorships, and grievance redressal.',
};

export default function ContactPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="kb-card p-6 sm:p-8 bg-surface space-y-5 text-sm leading-relaxed">
        <span className="kb-pill bg-cyan text-[#0f0f0f]">Support &amp; Grievance Redressal</span>
        <h1 className="font-display font-black text-3xl sm:text-4xl">Contact Ajeeb.lol</h1>
        <p>
          Need help with a task, payment, refund, account privacy request, or safety report? Reach our team
          using the verified channels below.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-paper border-2 border-border space-y-1">
            <p className="font-mono text-xs uppercase text-muted">General &amp; Billing Support</p>
            <p className="font-display font-black text-base">
              <a href="mailto:support@ajeeb.lol" className="underline">
                support@ajeeb.lol
              </a>
            </p>
            <p className="text-xs text-muted">Response SLA: 24–48 business hours (Mon–Sat, IST)</p>
          </div>

          <div className="p-4 rounded-xl bg-paper border-2 border-border space-y-1">
            <p className="font-mono text-xs uppercase text-muted">Safety &amp; Grievance Officer</p>
            <p className="font-display font-black text-base">
              <a href="mailto:grievance@ajeeb.lol" className="underline">
                grievance@ajeeb.lol
              </a>
            </p>
            <p className="text-xs text-muted">Escalations, takedowns &amp; IT Rules compliance</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-paper border-2 border-border space-y-1">
          <p className="font-mono text-xs uppercase text-muted">Operating Jurisdiction &amp; Brand</p>
          <p className="font-bold">Ajeeb (ajeeb.lol) — Digital Social Task &amp; Entertainment Platform</p>
          <p className="text-xs text-muted">
            Operating from India for global 18+ users. For in-app disputes or reports, you can also use the
            report button on any task or message thread.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 pt-2 text-xs font-mono">
          <Link href="/refund-policy" className="underline font-bold">
            Refund &amp; Cancellation Policy
          </Link>
          <Link href="/terms" className="underline font-bold">
            Terms of Service
          </Link>
          <Link href="/privacy" className="underline font-bold">
            Privacy Policy
          </Link>
          <Link href="/safety" className="underline font-bold">
            Safety Guidelines
          </Link>
        </div>
      </div>
    </div>
  );
}
