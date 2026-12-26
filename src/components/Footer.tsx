import React from 'react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t-2 border-border bg-surface mt-16 sm:mt-20 pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-acid text-[#111111] border-2 border-border font-display font-black">
              A!
            </span>
            <span className="font-display font-black text-xl">
              Aje<span className="text-coral">eb</span>.lol
            </span>
          </div>
          <p className="font-display font-bold text-lg mb-2">Life is boring. Ajeeb isn&apos;t.</p>
          <p className="text-sm text-muted max-w-md">
            An 18+ unconventional social task marketplace born in India and built for the whole internet.
            Every public task rotates out after 7 days so the feed stays alive, weird, and worth opening.
          </p>
          <p className="text-xs font-mono text-muted mt-4">
            Payments are tracked via verified provider webhooks — Ajeeb does not claim regulated escrow.
          </p>
        </div>

        <div>
          <h4 className="font-display font-black text-sm uppercase tracking-wider mb-3">Playground</h4>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/explore" className="hover:text-ink font-medium">Explore Bounties</Link></li>
            <li><Link href="/dive" className="hover:text-ink font-medium">Ajeeb Daily Dive</Link></li>
            <li><Link href="/surprise" className="hover:text-ink font-medium">Surprise Me</Link></li>
            <li><Link href="/sponsor" className="hover:text-ink font-medium">Ajeeb+ Pass &amp; Boosts</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-display font-black text-sm uppercase tracking-wider mb-3">Trust & Legal</h4>
          <ul className="space-y-2 text-sm text-muted">
            <li><Link href="/safety" className="hover:text-ink font-medium">Safety & Moderation Policy</Link></li>
            <li><Link href="/terms" className="hover:text-ink font-medium">Terms of Service (18+)</Link></li>
            <li><Link href="/privacy" className="hover:text-ink font-medium">Privacy & Data Retention</Link></li>
            <li><Link href="/refund-policy" className="hover:text-ink font-medium">Refund &amp; Cancellation Policy</Link></li>
            <li><Link href="/contact" className="hover:text-ink font-medium">Contact &amp; Grievance Support</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t-2 border-border py-4 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono text-muted">
          <span>© {new Date().getFullYear()} Ajeeb (ajeeb.lol). Adults 18+ only.</span>
          <span>Made for spontaneous humans · 7-day drop lifecycle</span>
        </div>
      </div>
    </footer>
  );
}
