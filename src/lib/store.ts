export interface StoreProduct {
  sku: string;
  name: string;
  tagline: string;
  priceMinor: number;
  currency: 'INR';
  billing: 'monthly' | 'one_time';
  category: 'pass' | 'pack' | 'boost' | 'powerup';
  badge: string;
  color: string;
  perks: string[];
}

export const STORE_PRODUCTS: StoreProduct[] = [
  {
    sku: 'ajeeb_pass_monthly',
    name: 'Ajeeb+ Chaos Pass',
    tagline: 'Unlimited Daily Dives, all Themed Packs, 0% boost fee discount, Verified Chaos Badge, and Ad-Free mode.',
    priceMinor: 14900,
    currency: 'INR',
    billing: 'monthly',
    category: 'pass',
    badge: 'MOST POPULAR · ₹149/mo',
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
    tagline: 'Permanently unlock Desi Pop, Street Food, and Internet Brainrot themed packs.',
    priceMinor: 14900,
    currency: 'INR',
    billing: 'one_time',
    category: 'pack',
    badge: 'SAVE 37% · ₹149',
    color: '#8B5CF6',
    perks: [
      'All 3 premium themed prompt packs forever',
      'Bonus rare Abyssal Chaos Buddy unlock',
      'Removes all site promo banners',
    ],
  },
  {
    sku: 'streak_freeze_2x',
    name: '2× Streak Freeze Shield',
    tagline: 'Missed a day of Ajeeb Dive? Protect your streak automatically.',
    priceMinor: 2900,
    currency: 'INR',
    billing: 'one_time',
    category: 'powerup',
    badge: 'IMPULSE · ₹29',
    color: '#00D4FF',
    perks: [
      '2 automatic Streak Freeze shields added to your account',
      'Keeps your Chaos Buddy unlock progress safe',
    ],
  },
  {
    sku: 'boost_hot_drop_24h',
    name: '24h Hot Drop Pin',
    tagline: 'Pin your task to the top of Explore with a fiery Hot Drop badge for 24 hours.',
    priceMinor: 9900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'QUICK BOOST · ₹99',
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
    priceMinor: 19900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'BEST VALUE · ₹199',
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
    priceMinor: 49900,
    currency: 'INR',
    billing: 'one_time',
    category: 'boost',
    badge: 'MAX REACH · ₹499',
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
