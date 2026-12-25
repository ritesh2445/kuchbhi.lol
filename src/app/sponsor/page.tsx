import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Flame, Sparkles, Megaphone, Check, ArrowRight, Zap } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Boost a Drop & Sponsor a 7-Day Challenge',
  description:
    'Pin your task as a Hot Drop from ₹99, get Mystery Box priority, or sponsor a 7-day brand/creator challenge built for Instagram Reels & YouTube Shorts.',
  alternates: { canonical: '/sponsor' },
  openGraph: {
    title: 'Boost & Sponsor a 7-Day Drop | KuchBhi.lol',
    description:
      'Hot Drop pins from ₹99 and viral brand/creator sponsored challenges (₹5k–₹25k) on India\'s chaotic bounty board.',
    url: '/sponsor',
  },
};

const BOOST_TIERS = [
  {
    name: '24h Hot Drop Pin',
    price: '₹99',
    badge: 'Quick Boost',
    bg: 'bg-surface',
    text: 'text-ink',
    accent: 'bg-acid text-[#0f0f0f]',
    perks: [
      'Pinned Hot Drop badge on Explore feed',
      'Higher ranking for 24 hours',
      'Works for paid bounties or free challenges',
    ],
    cta: 'Post & Boost',
    href: '/tasks/new',
  },
  {
    name: '3-Day Chaos Feature',
    price: '₹199',
    badge: 'Best Value',
    bg: 'bg-acid',
    text: 'text-[#0f0f0f]',
    accent: 'bg-[#0f0f0f] text-acid',
    perks: [
      '3 days featured at the top of Explore',
      'Included in Homepage Trending rotation',
      'Built for rapid applicants & viral shares',
    ],
    cta: 'Launch Hot Drop',
    href: '/tasks/new',
  },
  {
    name: 'Mystery Box Priority',
    price: '₹499',
    badge: 'Max Reach',
    bg: 'bg-coral',
    text: 'text-white',
    accent: 'bg-[#0f0f0f] text-acid',
    perks: [
      'Priority slot inside Surprise Me roulette',
      'Featured card on homepage corkboard',
      'Eligible to be picked for daily Reel feature',
    ],
    cta: 'Book Mystery Slot',
    href: 'mailto:hello@kuchbhi.lol?subject=Mystery%20Box%20Priority%20Slot%20(%E2%82%B9499)',
  },
];

export default function SponsorPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-10 md:py-14">
      {/* Header */}
      <div className="max-w-3xl mb-10">
        <span className="kb-pill bg-coral text-white mb-3 -rotate-1">
          <Flame className="w-3.5 h-3.5" /> Boosts &amp; Sponsored Drops
        </span>
        <h1 className="font-display font-black text-4xl md:text-6xl tracking-tight leading-[0.98] mb-4">
          Get your drop seen by India&apos;s most unhinged feed.
        </h1>
        <p className="text-base md:text-lg text-muted max-w-2xl">
          Whether you&apos;re a solo poster wanting faster applicants, a creator hunting viral Reel content, or a D2C brand launching a 7-day challenge — put your drop right in front of the crowd.
        </p>
      </div>

      {/* Self-serve boost tiers */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
        {BOOST_TIERS.map((tier, idx) => (
          <div
            key={tier.name}
            className={`kb-card p-6 flex flex-col ${tier.bg} ${tier.text} ${
              idx === 1 ? 'md:-translate-y-2 sm:rotate-[0.8deg]' : idx === 0 ? 'sm:-rotate-[0.6deg]' : 'sm:rotate-[0.5deg]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className={`kb-pill ${tier.accent} border-[#0f0f0f]`}>{tier.badge}</span>
              <span className="font-mono font-black text-3xl">{tier.price}</span>
            </div>
            <h2 className="font-display font-black text-2xl mb-4">{tier.name}</h2>
            <ul className="space-y-2.5 text-sm font-medium flex-1 mb-6">
              {tier.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2">
                  <Check className="w-4 h-4 shrink-0 mt-0.5 stroke-[3]" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
            <Link
              href={tier.href}
              className={`kb-btn w-full text-sm ${
                idx === 0 ? 'bg-coral text-white' : 'bg-[#0f0f0f] text-acid border-[#0f0f0f]'
              }`}
            >
              {tier.cta} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ))}
      </div>

      {/* Brand / Creator Sponsored Bounty Card */}
      <div className="kb-card p-7 md:p-10 bg-[#111114] text-[#faf6eb] border-border relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-acid/20 blur-3xl pointer-events-none" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative">
          <div className="lg:col-span-8">
            <span className="kb-pill bg-acid text-[#0f0f0f] border-[#0f0f0f] mb-3">
              <Megaphone className="w-3.5 h-3.5" /> Brands &amp; Creators
            </span>
            <h2 className="font-display font-black text-3xl md:text-4xl tracking-tight mb-3">
              Sponsored 7-Day Challenge — <span className="text-acid">₹5,000 to ₹25,000</span>
            </h2>
            <p className="text-sm md:text-base text-[#faf6eb]/85 max-w-2xl mb-5">
              Drop a branded challenge (e.g. <em>&ldquo;Best 15-sec roast of our new iced coffee wins ₹5,000&rdquo;</em>). We feature it at the top of KuchBhi.lol, slot it into Surprise Me, and shout it out in our daily Reels &amp; Shorts lineup.
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-mono text-acid">
              <span className="inline-flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> Custom prize pool</span>
              <span className="inline-flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> Reel/Short proof submissions</span>
              <span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5" /> Zero video-hosting bloat</span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3">
            <a
              href="mailto:hello@kuchbhi.lol?subject=Sponsor%20a%207-Day%20KuchBhi%20Challenge"
              className="kb-btn bg-acid text-[#0f0f0f] border-[#0f0f0f] text-sm py-3.5 w-full"
            >
              Book a Sponsored Drop <ArrowRight className="w-4 h-4" />
            </a>
            <p className="text-[11px] font-mono text-[#faf6eb]/70 text-center">
              Email: hello@kuchbhi.lol · Paid bounties carry a 15% platform fee (min ₹199).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
