import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Claim Your Anonymous Ask Link | Ajeeb.lol',
  description:
    'Get your personal ajeeb.lol/ask/@username link for Instagram Stories, TikTok & X. Receive anonymous confessions and export 1080x1080 Story Answer Cards.',
};

export default async function AskLandingPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect(`/ask/${user.username}`);
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-14">
      <div className="kb-card p-7 sm:p-9 bg-[#0f0f12] text-[#faf6eb] text-center space-y-5">
        <span className="kb-pill bg-berry text-white">🎭 VIRAL ANONYMOUS INBOX</span>
        <h1 className="font-display font-black text-4xl sm:text-5xl text-white leading-tight">
          Get your <span className="text-acid">ajeeb.lol/ask</span> link
        </h1>
        <p className="text-sm text-[#faf6eb]/80 max-w-md mx-auto">
          Drop your personal link in your Instagram Story or TikTok bio. Friends send anonymous confessions, dares, and questions with zero login — you answer on the feed &amp; export Story Cards!
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link href="/auth/register" className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] px-6 py-3">
            Claim My Link Free →
          </Link>
          <Link href="/auth/login" className="kb-btn bg-white text-[#0f0f0f] border-[#0f0f0f] px-5 py-3">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
