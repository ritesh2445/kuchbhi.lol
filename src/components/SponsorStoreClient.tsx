'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Crown, Flame, Sparkles, Megaphone, Check, ArrowRight, Zap, ShieldCheck } from 'lucide-react';
import { STORE_PRODUCTS, type StoreProduct } from '@/lib/store';
import { getContrastTextColor } from '@/lib/format';
import { HoloTiltCard } from './MotionFX';
import { useSound } from './SoundProvider';
import { useToast } from './ToastProvider';
import { useCurrency } from './CurrencyProvider';
import { openRazorpayCheckout } from '@/lib/razorpay-client';

const LOCAL_STATS_KEY = 'ajeeb_dive_stats_v1';

export function SponsorStoreClient() {
  const { play } = useSound();
  const { toast } = useToast();
  const { currency, formatPrice } = useCurrency();
  const [ownedSkus, setOwnedSkus] = useState<string[]>([]);
  const [buyingSku, setBuyingSku] = useState<string | null>(null);
  const [sandboxMode, setSandboxMode] = useState(true);

  useEffect(() => {
    fetch('/api/store/checkout', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (j.ok && j.data) {
          setSandboxMode(Boolean(j.data.sandboxMode));
          let localSkus: string[] = [];
          try {
            const raw = localStorage.getItem(LOCAL_STATS_KEY);
            if (raw) localSkus = JSON.parse(raw).unlockedSkus || [];
          } catch {
            // ignore
          }
          setOwnedSkus(Array.from(new Set([...(j.data.ownedSkus || []), ...localSkus])));
        }
      })
      .catch(() => {});
  }, []);

  const handleCheckout = async (product: StoreProduct) => {
    setBuyingSku(product.sku);
    play('coin');
    try {
      const res = await fetch('/api/store/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sku: product.sku, currency }),
      });
      const json = await res.json();
      if (!json.ok) {
        toast(json.error?.message || 'Checkout failed.', 'error');
        return;
      }

      const markUnlocked = () => {
        const next = Array.from(new Set([...ownedSkus, product.sku]));
        setOwnedSkus(next);
        try {
          const raw = localStorage.getItem(LOCAL_STATS_KEY);
          const parsed = raw ? JSON.parse(raw) : {};
          localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify({ ...parsed, unlockedSkus: next }));
        } catch {
          // ignore
        }
        play('reveal');
      };

      if (json.data.razorpayOrderId && json.data.razorpayKeyId) {
        await openRazorpayCheckout({
          keyId: json.data.razorpayKeyId,
          orderId: json.data.razorpayOrderId,
          amountMinor: json.data.amountMinor,
          currency: json.data.currency,
          description: product.name,
          onSuccess: async (payload) => {
            const vRes = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                purchaseId: json.data.purchaseId,
                razorpayOrderId: payload.razorpay_order_id,
                razorpayPaymentId: payload.razorpay_payment_id,
                razorpaySignature: payload.razorpay_signature,
              }),
            });
            const vJson = await vRes.json();
            if (vJson.ok) {
              markUnlocked();
              toast(`${product.name} unlocked! Payment verified 🎉`, 'success');
            } else {
              toast(vJson.error?.message || 'Could not verify payment.', 'error');
            }
          },
          onFailure: (msg) => toast(msg, 'error'),
        });
      } else {
        markUnlocked();
        toast(
          json.data.sandboxMode
            ? `${product.name} unlocked in Sandbox mode! 🎉`
            : `Order created for ${product.name}.`,
          'success'
        );
      }
    } catch {
      toast('Network error starting checkout. Please try again.', 'error');
    } finally {
      setBuyingSku(null);
    }
  };

  const passAndPacks = STORE_PRODUCTS.filter((p) => p.category !== 'boost');
  const boosts = STORE_PRODUCTS.filter((p) => p.category === 'boost');

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 md:py-14">
      {/* Header */}
      <div className="max-w-3xl mb-10">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="kb-pill bg-acid text-[#0f0f0f] -rotate-1">
            <Crown className="w-3.5 h-3.5" /> Ajeeb+ Pass, Packs &amp; Boosts
          </span>
          {sandboxMode && (
            <span className="kb-pill bg-surface text-muted">
              Sandbox Checkout Active
            </span>
          )}
        </div>
        <h1 className="font-display font-black text-4xl md:text-6xl tracking-tight leading-[0.96] mb-4">
          Power up your chaos. Own the feed.
        </h1>
        <p className="text-base md:text-lg text-muted max-w-2xl">
          Go unlimited on <strong>Ajeeb Dive</strong>, protect your streaks, pin Hot Drops to the top of Explore, or launch a 7-day sponsored challenge built for Reels &amp; Shorts.
        </p>
      </div>

      {/* Section 1: Passes, Dive Packs & Powerups */}
      <div className="mb-14">
        <h2 className="font-display font-black text-2xl md:text-3xl mb-5 flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-coral" /> Ajeeb+ Pass &amp; Dive Packs
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {passAndPacks.map((product, idx) => {
            const owned = ownedSkus.includes(product.sku);
            const isHero = idx === 0;
            return (
              <HoloTiltCard key={product.sku}>
                <div
                  className={`kb-card p-6 flex flex-col h-full ${
                    isHero ? 'bg-acid text-[#0f0f0f]' : 'bg-surface text-ink'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className="kb-pill border-[#0f0f0f]"
                      style={{
                        backgroundColor: isHero ? '#0f0f0f' : product.color,
                        color: isHero ? '#C8FF00' : getContrastTextColor(product.color),
                      }}
                    >
                      {owned ? 'UNLOCKED ✓' : product.badge}
                    </span>
                    <span className="font-mono font-black text-2xl">
                      {formatPrice(product.prices)}{product.billing === 'monthly' ? '/mo' : ''}
                    </span>
                  </div>
                  <h3 className="font-display font-black text-2xl mb-2">{product.name}</h3>
                  <p className="text-xs opacity-85 mb-4">{product.tagline}</p>
                  <ul className="space-y-2 text-sm font-medium flex-1 mb-6">
                    {product.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <Check className="w-4 h-4 shrink-0 mt-0.5 stroke-[3]" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                  {owned ? (
                    <Link href="/dive" className="kb-btn bg-[#0f0f0f] text-acid border-[#0f0f0f] w-full text-sm">
                      Open Ajeeb Dive →
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={buyingSku === product.sku}
                      onClick={() => handleCheckout(product)}
                      className={`kb-btn kb-btn-shine w-full text-sm ${
                        isHero
                          ? 'bg-[#0f0f0f] text-acid border-[#0f0f0f]'
                          : 'bg-coral text-white'
                      }`}
                    >
                      {buyingSku === product.sku ? 'Unlocking...' : `Unlock Now · ${formatPrice(product.prices)}`}
                    </button>
                  )}
                </div>
              </HoloTiltCard>
            );
          })}
        </div>
      </div>

      {/* Section 2: Hot Drop Boost Tiers */}
      <div className="mb-14">
        <h2 className="font-display font-black text-2xl md:text-3xl mb-5 flex items-center gap-2">
          <Flame className="w-6 h-6 text-coral" /> Hot Drop Task Boosts
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {boosts.map((product) => (
            <HoloTiltCard key={product.sku}>
              <div className="kb-card p-6 bg-surface flex flex-col h-full">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span
                    className="kb-pill"
                    style={{
                      backgroundColor: product.color,
                      color: getContrastTextColor(product.color),
                    }}
                  >
                    {product.badge}
                  </span>
                  <span className="font-mono font-black text-2xl">
                    {formatPrice(product.prices)}
                  </span>
                </div>
                <h3 className="font-display font-black text-xl mb-2">{product.name}</h3>
                <ul className="space-y-2 text-sm text-muted flex-1 mb-6">
                  {product.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <Check className="w-4 h-4 shrink-0 mt-0.5 text-ink stroke-[3]" />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={buyingSku === product.sku}
                  onClick={() => handleCheckout(product)}
                  className="kb-btn bg-acid text-[#0f0f0f] w-full text-sm"
                >
                  {buyingSku === product.sku ? 'Activating...' : `Activate Boost · ${formatPrice(product.prices)}`}
                </button>
              </div>
            </HoloTiltCard>
          ))}
        </div>
      </div>

      {/* Section 3: Brand / Creator Sponsored Bounty Card */}
      <div className="kb-card p-7 md:p-10 bg-[#111114] text-[#faf6eb] border-border relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-acid/20 blur-3xl pointer-events-none" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative">
          <div className="lg:col-span-8">
            <span className="kb-pill bg-acid text-[#0f0f0f] border-[#0f0f0f] mb-3">
              <Megaphone className="w-3.5 h-3.5" /> Brands &amp; Creators
            </span>
            <h2 className="font-display font-black text-3xl md:text-4xl tracking-tight mb-3">
              Sponsored 7-Day Challenge —{' '}
              <span className="text-acid">
                {currency === 'INR' ? '₹5,000 to ₹25,000' : currency === 'EUR' ? '€99 to €499' : currency === 'GBP' ? '£79 to £399' : '$99 to $499'}
              </span>
            </h2>
            <p className="text-sm md:text-base text-[#faf6eb]/85 max-w-2xl mb-5">
              Drop a branded challenge (e.g. <em>&ldquo;Best 15-sec roast of our new iced coffee wins ₹5,000&rdquo;</em>). We feature it at the top of Ajeeb.lol, slot it into Surprise Me + Daily Dive, and shout it out in our Reels &amp; Shorts lineup.
            </p>
            <div className="flex flex-wrap gap-3 text-xs font-mono text-acid">
              <span className="inline-flex items-center gap-1"><Zap className="w-3.5 h-3.5" /> Custom prize pool</span>
              <span className="inline-flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> Reel/Short proof submissions</span>
              <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> Transparent 15% fee</span>
            </div>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3">
            <a
              href="mailto:hello@ajeeb.lol?subject=Sponsor%20a%207-Day%20Ajeeb%20Challenge"
              className="kb-btn kb-btn-shine bg-acid text-[#0f0f0f] border-[#0f0f0f] text-sm py-3.5 w-full"
            >
              Book a Sponsored Drop <ArrowRight className="w-4 h-4" />
            </a>
            <p className="text-[11px] font-mono text-[#faf6eb]/70 text-center">
              Email: hello@ajeeb.lol · Verified webhooks, zero fake escrow claims.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
