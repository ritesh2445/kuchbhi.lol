import type { MultiCurrencyPrice, SupportedCurrency } from './geo';

export interface StoreProduct {
  sku: string;
  name: string;
  tagline: string;
  /** Localized prices in minor units — guaranteed >= $1.00 USD / ₹99 INR floor per purchase! */
  prices: MultiCurrencyPrice;
  /** Default INR priceMinor kept for backwards compatibility */
  priceMinor: number;
  currency: 'INR';
  billing: 'monthly' | 'one_time';
  category: 'pass' | 'pack' | 'boost' | 'powerup';
  badge: string;
  color: string;
  perks: string[];
}

export const BILLBOARD_PRICES: MultiCurrencyPrice = {
  INR: 14900, // ₹149 (~$1.75)
  USD: 299,   // $2.99
  EUR: 299,   // €2.99
  GBP: 249,   // £2.49
};

export const GOLDEN_PIN_PRICES: MultiCurrencyPrice = {
  INR: 9900,  // ₹99 (~$1.18)
  USD: 199,   // $1.99
  EUR: 199,   // €1.99
  GBP: 149,   // £1.49
};

export const STORE_PRODUCTS: StoreProduct[] = [
  {
    sku: 'ajeeb_pass_monthly',
    name: 'Ajeeb+ Chaos Pass',
    tagline: 'Unlimited Daily Dives, all Themed Packs, 2 monthly Streak Freezes, Verified Chaos Badge, and Ad-Free mode.',
    prices: { INR: 19900, USD: 499, EUR: 499, GBP: 399 },
    priceMinor: 19900,
    currency: 'INR',
    billing: 'monthly',
    category: 'pass',
    badge: 'MOST POPULAR',
    color: '#C8FF00',
    perks: [
      'Unlimited Dive rounds + all Themed Packs unlocked',
      '2 free Streak Freezes every month',
      'Holographic Verified Chaos Badge on profile & cards',
      'Ad-free experience + priority Mystery Box spins',
    ],
  },
  {
    sku: 'pack_all_bundle',
    name: 'All-Access Dive Pack Bundle',
    tagline: 'Permanently unlock Desi Pop, Street Food, and Internet Brainrot themed prompt packs.',
    prices: { INR: 19900, USD: 499, EUR: 499, GBP: 399 },
    priceMinor: 19900,
    currency: 'INR',
    billing: 'one_time',
    category: 'pack',
    badge: 'BEST BUNDLE',
    color: '#8B5CF6',
    perks: [
      'All 3 premium themed prompt packs forever',
      'Bonus rare Abyssal Chaos Buddy unlock',
      'Removes all site promo banners',
    ],
  },
  {
    sku: 'golden_wall_pin',
    name: 'Golden VIP Wall Sticker',
    tagline: 'Pin your thought to the top of the Wall of Unhinged Thoughts with holographic gold styling.',
    prices: GOLDEN_PIN_PRICES,
    priceMinor: GOLDEN_PIN_PRICES.INR,
    currency: 'INR',
    billing: 'one_time',
    category: 'powerup',
    badge: 'IMPULSE FLEX',
    color: '#FFB800',
    perks: [
      'Pinned above normal sticky notes on the homepage',
      '👑 VIP Golden Crown badge & neon foil border',
    ],
  },
  {
    sku: 'streak_freeze_2x',
    name: '2× Streak Freeze Shield',
    tagline: 'Missed a day of Ajeeb Dive? Protect your streak automatically.',
    prices: { INR: 9900, USD: 199, EUR: 199, GBP: 149 },
    priceMinor: 9900,
    currency: 'INR',
    billing: 'one_time',
    category: 'powerup',
    badge: 'STREAK SAVER',
    color: '#00D4FF',
    perks: [
      '2 automatic Streak Freeze shields added to your account',
      'Keeps your Chaos Buddy unlock progress safe',
    ],
  },
  {
    sku: 'billboard_takeover_24h',
    name: '24h Homepage Billboard Takeover',
    tagline: 'Hijack the giant neon billboard on Ajeeb.lol with your shoutout, @handle, or link for 24 hours.',
    prices: BILLBOARD_PRICES,
    priceMinor: BILLBOARD_PRICES.INR,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'VIRAL TAKEOVER',
    color: '#C8FF00',
    perks: [
      'Your message + @handle displayed live on the Homepage',
      'Optional clickable link (Instagram, startup, YouTube)',
      'Instant activation — visible to every global visitor',
    ],
  },
  {
    sku: 'priority_drop_1',
    name: 'Priority Drop (₹49)',
    tagline: 'Jump above free drops in Explore and award +50 ⭐ Ajeeb Stars to participants who tag your handle.',
    prices: { INR: 4900, USD: 149, EUR: 149, GBP: 129 },
    priceMinor: 4900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'PRIORITY #1',
    color: '#C8FF00',
    perks: [
      'Priority ranking above standard free drops for 7 days',
      'Participants earn +50 ⭐ Ajeeb Stars for tagging you',
      'Eligible for Brand / Creator Gift Giveaway Wheel',
    ],
  },
  {
    sku: 'priority_drop_2',
    name: 'Super Priority & Giveaway Pin',
    tagline: 'Top-of-feed Featured Giveaway slot + Homepage Trending + +100 ⭐ Stars for tagged entries.',
    prices: { INR: 9900, USD: 249, EUR: 249, GBP: 199 },
    priceMinor: 9900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'TOP PRIORITY',
    color: '#FF4D1F',
    perks: [
      'Pinned at the very top of Explore + Homepage Trending',
      'Participants earn +100 ⭐ Stars for posting & tagging you',
      'Includes Fair Random Gift Giveaway Winner Picker',
    ],
  },
  {
    sku: 'boost_hot_drop_24h',
    name: '24h Hot Drop Pin',
    tagline: 'Pin your task to the top of Explore with a fiery Hot Drop badge for 24 hours.',
    prices: { INR: 14900, USD: 299, EUR: 299, GBP: 249 },
    priceMinor: 14900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'QUICK BOOST',
    color: '#FFB800',
    perks: [
      'Featured Hot Drop badge on Explore feed',
      'Higher ranking for 24 hours',
      'Works on paid bounties or free challenges',
    ],
  },
  {
    sku: 'boost_chaos_3d',
    name: '3-Day Chaos Feature',
    tagline: '3 full days featured on Homepage Trending + Explore top slots.',
    prices: { INR: 29900, USD: 699, EUR: 699, GBP: 599 },
    priceMinor: 29900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'BEST VALUE',
    color: '#FF4D1F',
    perks: [
      '3 days featured at top of Explore',
      'Included in Homepage Trending corkboard',
      'Built for rapid applicants & viral shares',
    ],
  },
  {
    sku: 'boost_mystery_slot',
    name: 'Mystery Box Priority Slot',
    tagline: 'Push your drop straight into Surprise Me spins + homepage corkboard.',
    prices: { INR: 49900, USD: 999, EUR: 999, GBP: 799 },
    priceMinor: 49900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'MAX REACH',
    color: '#FF2E93',
    perks: [
      'Priority slot inside Surprise Me roulette',
      'Featured card on homepage corkboard',
      'Eligible for daily Reels & Shorts feature',
    ],
  },
];

export function getStoreProduct(sku: string): StoreProduct | undefined {
  return STORE_PRODUCTS.find((p) => p.sku === sku);
}

export function getProductAmountMinor(product: StoreProduct, currency: SupportedCurrency): number {
  return product.prices[currency] ?? product.prices.USD;
}
