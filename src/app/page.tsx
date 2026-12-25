import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Sparkles,
  Plus,
  Flame,
  ShieldCheck,
  Clock,
  Zap,
  HeartHandshake,
  BadgeIndianRupee,
} from 'lucide-react';
import { queryActiveTasks, listCategories } from '@/lib/tasks';
import { getHomepageAnnouncement } from '@/lib/settings';
import { getDb } from '@/db/client';
import { ensureMigrated } from '@/db/schema';
import { formatMoney, getContrastTextColor } from '@/lib/format';
import { TaskCard } from '@/components/TaskCard';
import { SurpriseBox } from '@/components/SurpriseBox';
import { MysteryTeaser } from '@/components/MysteryTeaser';
import { QuestStampCard } from '@/components/QuestStampCard';
import { HandArrow, HandUnderline, JaggedDivider, StarburstSeal } from '@/components/Scribbles';
import { DraggableHeroStickers, GlitchStamp, HoloTiltCard, MagneticWrap } from '@/components/MotionFX';
import { GooglyEyes, WeirdnessDial } from '@/components/ChaosEngine';
import { RunawayNormalButton } from '@/components/RunawayButton';
import { DoodleChaiUFO, DoodleMeltingSmiley, DoodlePigeonCEO, DoodleSquid } from '@/components/DoodleArt';
import { WallOfThoughts } from '@/components/WallOfThoughts';
import { LiveBillboard } from '@/components/LiveBillboard';
import { getDailyIssueNumber } from '@/lib/dive';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await ensureMigrated();
  const db = getDb();

  const [trendingRes, freeRes, categories, announcement, statsRes] = await Promise.all([
    queryActiveTasks({ sort: 'trending', limit: 6 }),
    queryActiveTasks({ type: 'free', sort: 'newest', limit: 3 }),
    listCategories(false),
    getHomepageAnnouncement(),
    Promise.all([
      db.execute({
        sql: `SELECT COUNT(*) AS cnt, COALESCE(SUM(reward_amount_minor), 0) AS pool FROM tasks WHERE status = 'active' AND visibility = 'public' AND (expires_at IS NULL OR expires_at > ?)`,
        args: [new Date().toISOString()],
      }),
      db.execute({ sql: `SELECT COUNT(*) AS cnt FROM users WHERE status = 'active'`, args: [] }),
    ]),
  ]);

  const liveTaskCount = Number(statsRes[0].rows[0]?.cnt ?? 0);
  const rewardPoolMinor = Number(statsRes[0].rows[0]?.pool ?? 0);
  const activeHumansCount = Number(statsRes[1].rows[0]?.cnt ?? 0);
  const mysteryTask = trendingRes.tasks[3] || trendingRes.tasks[0] || null;
  const heroCards = trendingRes.tasks.slice(0, 2);

  const marqueeItems = [
    'PAID SIDE QUESTS',
    'WEIRD DARES',
    '7-DAY EXPIRY',
    'ZERO BORING FEEDS',
    'SURPRISE ME ROULETTE',
    'CONSENT-FIRST 18+',
    'INDIA → GLOBAL',
    'NO DEAD LISTINGS',
  ];

  return (
    <div className="w-full overflow-x-clip">
      {/* Configurable top tape banner */}
      {announcement.enabled && (
        <div className="bg-[#0f0f0f] text-acid border-b-[2.5px] border-border px-3 sm:px-4 py-2 text-center">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-mono font-bold tracking-wide sm:tracking-wider">
            <span>⚡ {announcement.text}</span>
            <Link
              href={announcement.ctaHref}
              className="underline decoration-2 underline-offset-2 text-white hover:text-acid whitespace-nowrap"
            >
              {announcement.ctaLabel} →
            </Link>
          </div>
        </div>
      )}

      {/* ASYMMETRIC POSTER HERO */}
      <section className="max-w-7xl mx-auto px-4 pt-8 pb-10 sm:pt-10 sm:pb-12 md:pt-14 md:pb-16 relative">
        <DraggableHeroStickers />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center">
          {/* Left: Ransom-note display headline */}
          <div className="lg:col-span-7 relative min-w-0">
            <div className="inline-flex flex-wrap items-center gap-2.5 mb-4 sm:mb-5">
              <GooglyEyes compact />
              <span className="kb-pill bg-acid text-[#0f0f0f] sm:-rotate-2 shadow-sticker-sm">
                <Flame className="w-3.5 h-3.5" /> India&apos;s 7-Day Bounty Board
              </span>
              <span className="kb-pill bg-surface text-ink sm:rotate-1">
                {liveTaskCount} live drops right now
              </span>
            </div>

            <h1 className="font-display font-black leading-[0.98] tracking-[-0.04em] text-[38px] sm:text-6xl md:text-7xl lg:text-[82px] mb-5 sm:mb-6 break-words">
              <span className="kb-marker-strike text-ink/75 inline-block mr-2">
                Life is boring.
              </span>
              <br />
              <GlitchStamp
                text="Ajeeb"
                className="bg-acid text-[#0f0f0f] border-[3px] border-border px-2.5 sm:px-3 py-0.5 sm:py-1 sm:-rotate-2 shadow-sticker mt-2 mr-2"
              />
              <span className="inline-block text-coral relative sm:rotate-1 mt-2">
                isn&apos;t.
                <HandUnderline className="absolute -bottom-2 left-0 w-full h-3 sm:h-4 text-ink" />
              </span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl font-medium text-ink/85 max-w-xl mb-6 sm:mb-8 leading-snug">
              Post a crazy, funny, or useful task starting at <strong className="text-ink">₹199</strong>, plunge into the <strong>Daily Ajeeb Dive</strong> rarity game, or spin the mystery box. Every drop vanishes in 7 days.
            </p>

            {/* Primary CTA cluster with magnetic spring pull + hand-drawn arrow */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 relative">
              <MagneticWrap>
                <Link
                  href="/tasks/new"
                  className="kb-btn kb-btn-shine bg-coral text-white text-sm sm:text-base md:text-lg px-4 sm:px-6 py-3 sm:py-3.5 shadow-sticker sm:hover:-rotate-1 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[3]" /> Post a Task
                </Link>
              </MagneticWrap>
              <MagneticWrap>
                <Link
                  href="/dive"
                  data-sfx="whoosh"
                  className="kb-btn kb-btn-shine bg-violet text-white text-sm sm:text-base md:text-lg px-4 sm:px-5 py-3 sm:py-3.5 shadow-sticker sm:hover:rotate-1 whitespace-nowrap"
                >
                  🦑 Play Daily Dive
                </Link>
              </MagneticWrap>
              <MagneticWrap>
                <Link
                  href="/surprise"
                  data-sfx="whoosh"
                  className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] text-sm sm:text-base md:text-lg px-4 sm:px-5 py-3 sm:py-3.5 shadow-sticker sm:-rotate-1 sm:hover:rotate-2 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" /> Surprise Me
                </Link>
              </MagneticWrap>
              <HandArrow className="hidden xl:block w-20 h-10 text-ink -ml-1 -mt-8 -rotate-12" />
            </div>

            {/* Absurd Runaway "Make Site Normal" gag button */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="font-mono text-[11px] text-muted">Too chaotic?</span>
              <RunawayNormalButton />
            </div>

            {/* Honest live DB stats strip */}
            <div className="mt-7 sm:mt-9 grid grid-cols-3 gap-2 sm:gap-3 max-w-lg">
              <div className="kb-card p-2.5 sm:p-3 bg-surface sm:-rotate-1 min-w-0">
                <p className="font-mono font-black text-base sm:text-xl md:text-2xl leading-none truncate">{liveTaskCount}</p>
                <p className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-muted mt-1 truncate">Active Drops</p>
              </div>
              <div className="kb-card p-2.5 sm:p-3 bg-acid text-[#0f0f0f] sm:rotate-1 min-w-0">
                <p className="font-mono font-black text-base sm:text-xl md:text-2xl leading-none truncate">
                  {rewardPoolMinor > 0 ? formatMoney(rewardPoolMinor, 'INR') : '₹0'}
                </p>
                <p className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider opacity-80 mt-1 truncate">Open Pool</p>
              </div>
              <div className="kb-card p-2.5 sm:p-3 bg-sky text-[#0f0f0f] sm:-rotate-1 min-w-0">
                <p className="font-mono font-black text-base sm:text-xl md:text-2xl leading-none truncate">{activeHumansCount}</p>
                <p className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider opacity-80 mt-1 truncate">Humans In</p>
              </div>
            </div>
          </div>

          {/* Right: Pinned live corkboard preview */}
          <div className="lg:col-span-5 relative pt-5 sm:pt-4 min-w-0">
            <div className="hidden sm:block absolute -top-10 left-2 z-20 pointer-events-none">
              <DoodleChaiUFO className="w-24 h-24" />
            </div>
            <StarburstSeal className="w-16 h-16 sm:w-24 sm:h-24 bg-coral text-white text-[9px] sm:text-xs absolute -top-2 right-1 sm:-top-5 sm:-right-2 z-20 rotate-12 shadow-lg">
              7 DAYS<br />OR<br />POOF!
            </StarburstSeal>

            <div className="space-y-4 relative">
              {heroCards.length > 0 ? (
                heroCards.map((t, i) => (
                  <HoloTiltCard
                    key={t.id}
                    className={i === 0 ? 'sm:-rotate-2 z-10' : 'sm:rotate-2 sm:ml-4 md:ml-8'}
                  >
                    <Link
                      href={`/tasks/${t.id}`}
                      className="block kb-card kb-card-hover p-4 sm:p-5 relative bg-surface"
                    >
                      <span
                        className={`kb-tape -top-2 ${i === 0 ? 'left-6 sm:left-8 -rotate-3' : 'right-6 sm:right-8 rotate-3'}`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pr-10 sm:pr-0">
                        <span
                          className="kb-pill"
                          style={{
                            backgroundColor: t.category.color,
                            color: getContrastTextColor(t.category.color),
                          }}
                        >
                          {t.category.name}
                        </span>
                        <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-[#0f0f0f] text-acid border border-border shrink-0">
                          {t.taskType === 'paid'
                            ? formatMoney(t.rewardAmountMinor, t.currency)
                            : 'FREE'}
                        </span>
                      </div>
                      <p className="font-display font-black text-base sm:text-lg leading-snug mb-1">
                        {t.title}
                      </p>
                      <p className="text-xs font-mono text-muted truncate">
                        by @{t.creator.username} · {t.applicationsCount} already jumped in
                      </p>
                    </Link>
                  </HoloTiltCard>
                ))
              ) : (
                <div className="kb-card p-6 bg-acid text-[#0f0f0f] sm:-rotate-2">
                  <p className="font-display font-black text-2xl mb-2">Board is wide open!</p>
                  <p className="text-sm font-medium mb-4">
                    Be the first human to pin a wild task for the next 7 days.
                  </p>
                  <Link href="/tasks/new" className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-sm">
                    Pin First Task →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* TILTED MARQUEE TAPE */}
      <div className="relative w-full py-5 overflow-hidden select-none">
        <div className="w-[108%] -ml-[4%] bg-[#0f0f0f] text-acid border-y-[3px] border-border py-2.5 sm:py-3 sm:-rotate-[1.1deg] shadow-md">
          <div className="flex whitespace-nowrap animate-marquee gap-6 sm:gap-8 font-display font-black text-sm sm:text-lg md:text-xl tracking-wide">
            {[...marqueeItems, ...marqueeItems, ...marqueeItems].map((word, idx) => (
              <span key={idx} className="inline-flex items-center gap-6 sm:gap-8">
                {word}
                <span className="text-coral">✦</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* LIVE BILLBOARD TAKEOVER (₹49 Viral Impulse Monetization) */}
      <section className="max-w-7xl mx-auto px-4 mt-8">
        <LiveBillboard />
      </section>

      {/* WEIRDNESS DIAL (Interactive Chaos Mutator 0 -> 11) */}
      <section className="max-w-7xl mx-auto px-4 mt-6">
        <WeirdnessDial />
      </section>

      {/* QUEST STAMP CARD (Zeigarnik progress hook) */}
      <section className="max-w-7xl mx-auto px-4 mt-8">
        <QuestStampCard />
      </section>

      {/* DAILY AJEEB DIVE SPOTLIGHT (Krillion-inspired rarity game) */}
      <section className="max-w-7xl mx-auto px-4 mt-12">
        <HoloTiltCard>
          <div className="kb-card p-6 md:p-8 bg-gradient-to-br from-[#0B1026] via-[#24135F] to-[#0E0E12] text-[#faf6eb] border-border relative overflow-hidden">
            <div className="absolute -right-12 -bottom-12 w-56 h-56 rounded-full bg-sky/20 blur-3xl pointer-events-none" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative">
              <div className="lg:col-span-8 flex items-start gap-4">
                <DoodleSquid className="hidden sm:block w-24 h-24 shrink-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    <span className="kb-pill bg-acid text-[#0f0f0f] border-[#0f0f0f]">
                      🦑 NEW · DAILY DIVE #{getDailyIssueNumber()}
                    </span>
                    <span className="kb-pill bg-coral text-white border-[#0f0f0f]">
                      💣 CHAOS BOMB PARTY MODE
                    </span>
                  </div>
                  <h2 className="font-display font-black text-3xl md:text-4xl tracking-tight mb-2">
                    How weird is your brain? Plunge to <span className="text-acid">One in an Ajeeb</span>.
                  </h2>
                  <p className="text-sm md:text-base text-[#faf6eb]/85 max-w-2xl">
                    5 global prompts every day. Type the <strong>rarest</strong> valid answer you can think of — basic answers stay at the surface, obscure deep cuts sink past 5,000m. Unlock Chaos Buddies &amp; share spoiler-free scorecards.
                  </p>
                </div>
              </div>
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-2.5">
                <Link
                  href="/dive"
                  data-sfx="whoosh"
                  className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] text-base py-3.5 w-full"
                >
                  Play Today&apos;s Dive →
                </Link>
                <Link
                  href="/sponsor"
                  className="kb-btn bg-white/10 text-white border-white/30 text-xs py-2.5 w-full hover:bg-white/20"
                >
                  Unlock Themed Packs &amp; Ajeeb+ Pass
                </Link>
              </div>
            </div>
          </div>
        </HoloTiltCard>
      </section>

      {/* SURPRISE ME INTERACTIVE CRATE */}
      <section className="max-w-7xl mx-auto px-4 mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
          <div>
            <p className="font-mono font-bold text-xs uppercase tracking-widest text-coral mb-1">
              Signature Feature · Zero Scroll Fatigue
            </p>
            <h2 className="font-display font-black text-3xl md:text-4xl tracking-tight">
              Let the internet pick your next move.
            </h2>
          </div>
          <Link href="/surprise" className="font-display font-bold text-sm underline decoration-2 underline-offset-4 hover:text-coral">
            Open full-screen Surprise Lab →
          </Link>
        </div>
        <SurpriseBox compact categories={categories} />
      </section>

      {/* MYSTERY TEASER (Curiosity-gap reveal) */}
      <section className="max-w-7xl mx-auto px-4 mt-14">
        <MysteryTeaser task={mysteryTask} />
      </section>

      {/* TRENDING TASKS */}
      <section className="max-w-7xl mx-auto px-4 mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <span className="kb-pill bg-coral text-white mb-2 -rotate-1">
              <Flame className="w-3.5 h-3.5" /> Trending Now
            </span>
            <h2 className="font-display font-black text-3xl md:text-5xl tracking-tight">
              Hot drops disappearing soon.
            </h2>
          </div>
          <Link href="/explore" className="kb-btn bg-acid text-[#0f0f0f] text-sm">
            See All {liveTaskCount} Tasks <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {trendingRes.tasks.map((task, idx) => (
            <TaskCard key={task.id} task={task} index={idx} />
          ))}
        </div>
      </section>

      {/* FREE COMMUNITY CHALLENGES */}
      {freeRes.tasks.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="kb-pill bg-sky text-[#0f0f0f] mb-2 rotate-1">
                <Zap className="w-3.5 h-3.5" /> Zero Rupees, Maximum Lore
              </span>
              <h2 className="font-display font-black text-3xl md:text-4xl tracking-tight">
                Free community challenges
              </h2>
            </div>
            <Link
              href="/explore?type=free"
              className="font-display font-bold text-sm underline decoration-2 underline-offset-4 hover:text-coral"
            >
              All free challenges →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {freeRes.tasks.map((task, idx) => (
              <TaskCard key={task.id} task={task} index={idx + 2} />
            ))}
          </div>
        </section>
      )}

      {/* WALL OF UNHINGED THOUGHTS (Endless scrolling community brain dump) */}
      <WallOfThoughts />

      {/* JAGGED DIVIDER */}
      <div className="mt-20">
        <JaggedDivider colorClass="text-ink" />
      </div>

      {/* HOW IT WORKS */}
      <section className="bg-surface border-b-[2.5px] border-border py-16 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
            <div className="max-w-xl">
              <span className="kb-pill bg-mango text-[#0f0f0f] mb-2">How This Circus Works</span>
              <h2 className="font-display font-black text-3xl md:text-5xl tracking-tight">
                Three steps from bored to story-worthy.
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <DoodlePigeonCEO className="w-20 h-20 sm:w-24 sm:h-24" />
              <DoodleMeltingSmiley className="w-16 h-16 sm:w-20 sm:h-20" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                bg: 'bg-acid text-[#0f0f0f]',
                title: 'Drop a weird task',
                desc: 'Offer real money or keep it free. Add photos, remote or city location, and clear completion rules. Your drop goes live for 7 days.',
              },
              {
                num: '02',
                bg: 'bg-sky text-[#0f0f0f]',
                title: 'Pick your human',
                desc: 'Review applications, check ratings & mutual interests, and accept the person with the right energy. Chat unlocks instantly.',
              },
              {
                num: '03',
                bg: 'bg-coral text-white',
                title: 'Do it, settle, review',
                desc: 'Paid gigs use verified payment webhooks & transparent commission. Confirm completion, leave an honest rating, collect lore.',
              },
            ].map((step, i) => (
              <div
                key={step.num}
                className={`kb-card p-6 ${step.bg} ${i === 1 ? 'sm:rotate-1' : i === 0 ? 'sm:-rotate-1' : 'sm:-rotate-0.5'}`}
              >
                <span className="font-mono font-black text-4xl opacity-80">{step.num}</span>
                <h3 className="font-display font-black text-2xl mt-3 mb-2">{step.title}</h3>
                <p className="text-sm font-medium opacity-90 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SPONSOR & HOT DROP REVENUE BANNER */}
      <section className="max-w-7xl mx-auto px-4 mt-14">
        <div className="kb-card p-5 sm:p-6 md:p-8 bg-acid text-[#0f0f0f] flex flex-col md:flex-row items-start md:items-center justify-between gap-5 sm:gap-6 sm:-rotate-[0.4deg]">
          <div className="max-w-2xl">
            <span className="kb-pill bg-[#0f0f0f] text-acid border-[#0f0f0f] mb-2">
              <Flame className="w-3.5 h-3.5" /> For Brands, Creators &amp; Chaos Posters
            </span>
            <h2 className="font-display font-black text-2xl md:text-3xl tracking-tight mb-1.5">
              Want instant eyeballs? Pin a Hot Drop or sponsor a viral challenge.
            </h2>
            <p className="text-sm font-medium opacity-85">
              Boost your task from <strong>₹99</strong> for pinned feed + Mystery Box priority, or launch a 7-day brand/creator bounty built to hit Reels &amp; Shorts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/sponsor" className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] text-sm px-5 py-3">
              See Boost &amp; Sponsor Plans <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* TRUST & SAFETY MANIFESTO */}
      <section className="max-w-7xl mx-auto px-4 mt-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="kb-card p-6 bg-surface">
            <ShieldCheck className="w-8 h-8 text-coral mb-3" />
            <h3 className="font-display font-black text-xl mb-1.5">Adults 18+ & Safe</h3>
            <p className="text-sm text-muted">
              No illegal tasks, harassment, dangerous dares, coercion, or non-consensual activity. Every report hits a real moderation queue with audit logs.
            </p>
          </div>
          <div className="kb-card p-6 bg-surface">
            <Clock className="w-8 h-8 text-violet mb-3" />
            <h3 className="font-display font-black text-xl mb-1.5">7-Day Drop Rule</h3>
            <p className="text-sm text-muted">
              Public tasks expire after 7 days so feeds never rot. Legal records, payments, reviews, and audit logs remain safely archived separately.
            </p>
          </div>
          <div className="kb-card p-6 bg-surface">
            <div className="flex items-center gap-2 mb-3">
              <HeartHandshake className="w-8 h-8 text-berry" />
              <BadgeIndianRupee className="w-7 h-7 text-ink" />
            </div>
            <h3 className="font-display font-black text-xl mb-1.5">Built for Reels &amp; Cash</h3>
            <p className="text-sm text-muted">
              Every completed bounty can link straight to an Instagram Reel or YouTube Short. Transparent 15% platform fee, verified webhooks, zero fake escrow claims.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
