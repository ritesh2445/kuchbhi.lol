export type RarityTier = 'surface' | 'twilight' | 'midnight' | 'abyss' | 'one_in_ajeeb';

export interface DivePrompt {
  id: string;
  packId: string;
  category: string;
  question: string;
  hint: string;
  timeLimitSec: number;
  /** High-frequency "normie" answers everyone guesses first (shallow depth) */
  commonAnswers: string[];
  /** Medium-frequency answers */
  midAnswers: string[];
  /** Deep / obscure valid answers that score massive depth */
  rareAnswers: string[];
}

export interface DivePack {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  color: string;
  isPremium: boolean;
  sku?: string;
  priceInr?: number;
}

export interface ChaosBuddy {
  id: string;
  name: string;
  emoji: string;
  title: string;
  unlockRule: string;
  minStreak?: number;
  minTotalDepth?: number;
  color: string;
}

export const CHAOS_BUDDIES: ChaosBuddy[] = [
  {
    id: 'baby_chai',
    name: 'Cutting Chai',
    emoji: '🫖',
    title: 'Starter Sidekick',
    unlockRule: 'Free for every diver',
    color: '#C8FF00',
  },
  {
    id: 'pigeon_ceo',
    name: 'Traffic Pigeon',
    emoji: '🐦',
    title: '2-Day Streak',
    unlockRule: 'Reach a 2-day Daily Dive streak',
    minStreak: 2,
    color: '#00D4FF',
  },
  {
    id: 'samosa_ghost',
    name: '3AM Samosa',
    emoji: '🥟',
    title: '5,000m Total Depth',
    unlockRule: 'Accumulate 5,000m total depth',
    minTotalDepth: 5000,
    color: '#FFB800',
  },
  {
    id: 'glitch_octopus',
    name: 'Abyssal Octo',
    emoji: '🦑',
    title: '5-Day Streak',
    unlockRule: 'Reach a 5-day Daily Dive streak',
    minStreak: 5,
    color: '#8B5CF6',
  },
  {
    id: 'evil_ajeeb',
    name: 'One-in-an-Ajeeb',
    emoji: '👾',
    title: '15,000m Legend',
    unlockRule: 'Accumulate 15,000m total depth',
    minTotalDepth: 15000,
    color: '#FF2E93',
  },
];

export const DIVE_PACKS: DivePack[] = [
  {
    id: 'daily',
    name: 'Daily Dive',
    tagline: '5 global prompts every day. Same board for everyone. Go as rare as you dare.',
    badge: 'FREE DAILY',
    color: '#C8FF00',
    isPremium: false,
  },
  {
    id: 'community',
    name: 'Community Questions',
    tagline: '100% real questions asked by Ajeeb humans. Drop yours and see what people answer.',
    badge: 'LIVE HUMANS',
    color: '#00D4FF',
    isPremium: false,
  },
  {
    id: 'desi-pop',
    name: 'Desi Pop & Bollywood Deep Cuts',
    tagline: 'Obscure 90s villains, cult dialogues, underrated Indie bands & meme lore.',
    badge: '₹79 PACK',
    color: '#FF4D1F',
    isPremium: true,
    sku: 'pack_desi_pop',
    priceInr: 79,
  },
  {
    id: 'street-food',
    name: 'Indian Street Food & Night Cravings',
    tagline: 'Skip pani puri. Name the hyper-regional snacks only locals know.',
    badge: '₹79 PACK',
    color: '#FFB800',
    isPremium: true,
    sku: 'pack_street_food',
    priceInr: 79,
  },
  {
    id: 'internet-brainrot',
    name: 'Unhinged Internet & Tech Lore',
    tagline: 'Dead startups, cursed UI patterns, viral Indian reels, and niche games.',
    badge: '₹79 PACK',
    color: '#8B5CF6',
    isPremium: true,
    sku: 'pack_brainrot',
    priceInr: 79,
  },
];

export const DIVE_PROMPT_BANK: DivePrompt[] = [
  // Daily pool (rotates deterministically by date)
  {
    id: 'p_indian_city',
    packId: 'daily',
    category: 'Geography',
    question: 'Name an Indian city with a population over 1 lakh',
    hint: 'Avoid Mumbai, Delhi, Bengaluru — dig deeper!',
    timeLimitSec: 30,
    commonAnswers: ['mumbai', 'delhi', 'new delhi', 'bengaluru', 'bangalore', 'hyderabad', 'chennai', 'kolkata', 'pune', 'jaipur', 'ahmedabad'],
    midAnswers: ['surat', 'lucknow', 'indore', 'bhopal', 'chandigarh', 'kochi', 'coimbatore', 'nagpur', 'patna', 'vadodara', 'mysuru', 'mysore', 'visakhapatnam', 'guwahati'],
    rareAnswers: ['shillong', 'aizawl', 'imphal', 'hubballi', 'belagavi', 'siliguri', 'dhanbad', 'warangal', 'jamshedpur', 'tiruchirappalli', 'madurai', 'solapur', 'kolhapur', 'nanded', 'bhilai', 'rourkela', 'cuttack', 'jabalpur', 'ujjain', 'ajmer', 'bikaner', 'jodhpur', 'kota', 'moradabad', 'bareilly', 'aligarh', 'gorakhpur', 'durgapur', 'asansol', 'nellore', 'guntur', 'kakinada', 'thrissur', 'kozhikode', 'kollam', 'salem', 'erode', 'vellore', 'tiruppur', 'panipat', 'rohtak', 'hisar', 'karnal', 'patiala', 'bathinda', 'jalandhar', 'haldwani', 'haridwar', 'dehradun', 'agartala', 'kohima', 'itanagar', 'gangtok', 'leh'],
  },
  {
    id: 'p_midnight_snack',
    packId: 'daily',
    category: 'Food',
    question: 'Name a snack people eat after midnight in India',
    hint: 'Everyone types Maggi. What else hits at 2 AM?',
    timeLimitSec: 30,
    commonAnswers: ['maggi', 'maggie', 'pizza', 'chips', 'lays', 'burger', 'samosa', 'biscuits', 'chai', 'momos', 'ice cream', 'chocolate'],
    midAnswers: ['parle g', 'kurkure', 'bhujia', 'popcorn', 'toast', 'omelette', 'bread omelette', 'shawarma', 'biryani', 'noodles', 'sandwich', 'fries', 'brownie', 'cake', 'bhel'],
    rareAnswers: ['khakhra', 'thepla', 'makhana', 'bun maska', 'keema pav', 'anda bhurji', 'poha', 'vada pav', 'dabeli', 'kathi roll', 'frankie', 'chana jor garam', 'murmura', 'peanut chikki', 'chakli', 'mathri', 'farsan', 'gathiya', 'sev puri', 'misal', 'akuri', 'idli podi', 'kothu parotta', 'egg puff', 'banana chips', 'roasted chana', 'haldiram bhujia', 'wai wai', 'yippee', 'top ramen', 'cup noodles', 'cheese toast', 'garlic bread'],
  },
  {
    id: 'p_excuse_boss',
    packId: 'daily',
    category: 'Chaos Life',
    question: 'Name a classic excuse for being late to work or college',
    hint: 'Skip "traffic" and "overslept". Get weirdly specific!',
    timeLimitSec: 30,
    commonAnswers: ['traffic', 'overslept', 'alarm', 'sick', 'fever', 'headache', 'bus', 'train', 'rain', 'doctor', 'family emergency', 'car broke down'],
    midAnswers: ['flat tire', 'puncture', 'metro', 'uber', 'auto', 'wifi', 'power cut', 'stomach ache', 'dentist', 'keys', 'water', 'elevator'],
    rareAnswers: ['cow on road', 'monkey stole keys', 'locked inside bathroom', 'dog ate charger', 'waterlogging', 'barat', 'baraat', 'wedding procession', 'stray dog', 'geyser broke', 'plumber', 'landlord', 'delivery guy', 'otp', 'cat on laptop', 'bike ran out of petrol', 'helmet stolen', 'shoe broke', 'wrong train', 'fell asleep on metro', 'flooded street', 'power outage'],
  },
  {
    id: 'p_90s_cartoon',
    packId: 'daily',
    category: 'Nostalgia',
    question: 'Name a cartoon or anime that aired on Indian TV',
    hint: 'Shinchan and Doraemon are surface-level. Dig into the vault!',
    timeLimitSec: 30,
    commonAnswers: ['shinchan', 'doraemon', 'chhota bheem', 'pokemon', 'tom and jerry', 'ben 10', 'dragon ball z', 'naruto', 'oggy', 'motu patlu', 'powerpuff girls'],
    midAnswers: ['beyblade', 'courage the cowardly dog', 'dexter', 'scooby doo', 'phineas and ferb', 'ninja hattori', 'perman', 'mr bean', 'johnny bravo', 'popeye', 'looney tunes', 'noddy', 'oswald', 'richie rich'],
    rareAnswers: ['swat kats', 'kick buttowski', 'kid vs kat', 'slugterra', 'idaten jump', 'kochikame', 'hagemaru', 'kiteretsu', 'ultra b', 'lucky man', 'monster kid', 'digimon', 'cardcaptor sakura', 'inazuma eleven', 'zatch bell', 'bakugan', 'samurai jack', 'ed edd n eddy', 'billy and mandy', 'foster home', 'recess', 'kim possible', 'american dragon', 'talespin', 'ducktales', 'aladdin', 'bob the builder', 'pingu', 'shaun the sheep', 'horrid henry', 'supa strikas', 'roll no 21', 'krish trish and baltiboy', 'mighty raju', 'bandbudh aur budbak'],
  },
  {
    id: 'p_weird_skill',
    packId: 'daily',
    category: 'Weird & Random',
    question: 'Name a strangely specific talent someone could get paid for on Ajeeb',
    hint: 'Go beyond coding or design — think weird human superpowers!',
    timeLimitSec: 30,
    commonAnswers: ['coding', 'design', 'photography', 'writing', 'video editing', 'singing', 'dancing', 'cooking', 'drawing', 'gaming', 'music', 'tutoring'],
    midAnswers: ['voice acting', 'roasting', 'memes', 'tarot', 'astrology', 'chess', 'standup', 'comedy', 'beatboxing', 'calligraphy', 'origami', 'magic'],
    rareAnswers: ['whistling', 'mimicry', 'voice impressions', 'alarm recording', 'queue holding', 'speed cubing', 'rubiks cube', 'juggling', 'ventriloquism', 'handwriting', 'excel art', 'powerpoint night', 'dating profile audit', 'playlist curation', 'thrift hunting', 'bargaining', 'street food tour', 'plant sitting', 'pet whispering', 'dubbing', 'lip reading', 'pen spinning', 'cardistry', 'balloon animals', 'trivia hosting', 'escape room', 'geoguessr'],
  },
  {
    id: 'p_bollywood_villain',
    packId: 'daily',
    category: 'Movies',
    question: 'Name an iconic Bollywood movie villain or antagonist',
    hint: 'Gabbar & Mogambo are way too common!',
    timeLimitSec: 30,
    commonAnswers: ['gabbar', 'gabbar singh', 'mogambo', 'shakaal', 'kancha', 'kancha cheena', 'crime master gogo', 'jaikal', 'bulla', 'dr dang'],
    midAnswers: ['langda tyagi', 'ramadhir singh', 'bhiku mhatre', 'kaleen bhaiya', 'bhatia', 'munna bhaiya', 'gaitonde', 'raka', 'lajja shankar', 'maharani'],
    rareAnswers: ['gokul pandit', 'katya', 'teja', 'lion', 'ajit', 'sukhi lala', 'kesariya vilayati', 'shankara', 'dheeraj pandey', 'balli', 'ranga', 'inspector gaitonde', 'vikram rathore', 'kabir', 'jim', 'abrar', 'bobby deol', 'khilji', 'alauddin khilji', 'bhallaladeva', 'katappa', 'chatur', 'virus', 'dr asthana', 'shashank', 'raghav', 'raman raghav'],
  },
  {
    id: 'p_app_on_phone',
    packId: 'daily',
    category: 'Tech',
    question: 'Name an app almost every Indian Gen-Z has on their phone',
    hint: 'Instagram & WhatsApp = plankton tier!',
    timeLimitSec: 30,
    commonAnswers: ['instagram', 'whatsapp', 'youtube', 'snapchat', 'spotify', 'gpay', 'google pay', 'phonepe', 'paytm', 'zomato', 'swiggy', 'amazon', 'flipkart', 'chrome'],
    midAnswers: ['blinkit', 'zepto', 'instamart', 'uber', 'ola', 'rapido', 'netflix', 'hotstar', 'jiohotstar', 'telegram', 'discord', 'reddit', 'linkedin', 'x', 'twitter', 'cred', 'myntra'],
    rareAnswers: ['letterboxd', 'duolingo', 'pinterest', 'notion', 'obsidian', 'strava', 'lichess', 'chess.com', 'inshorts', 'splitwise', 'digilocker', 'irctc', 'where is my train', 'redbus', 'bookmyshow', 'district', 'nykaa', 'ajio', 'meesho', 'urban company', 'porter', 'blu smart', 'namma yatri', 'bharatpe', 'groww', 'zerodha', 'kite', 'capcut', 'lightroom', 'vsco', 'snapseed', 'canva', 'hinge', 'bumble', 'locket', 'bereal'],
  },
  // Premium Pack: Desi Pop
  {
    id: 'dp_dialogue',
    packId: 'desi-pop',
    category: 'Bollywood',
    question: 'Name a cult Indian web series released after 2018',
    hint: 'Mirzapur and Sacred Games are surface!',
    timeLimitSec: 30,
    commonAnswers: ['mirzapur', 'sacred games', 'panchayat', 'family man', 'the family man', 'scam 1992', 'kota factory', 'farzi', 'paatal lok'],
    midAnswers: ['asur', 'gullak', 'tvf pitchers', 'aspirants', 'made in heaven', 'delhi crime', 'special ops', 'guns and gulaabs', 'kohrra', 'rocket boys'],
    rareAnswers: ['tabbar', 'jamtara', 'aranyak', 'grahan', 'khakee', 'jubilee', 'dahaad', 'kaala paani', 'railway men', 'the railway men', 'mamla legal hai', 'laakhon mein ek', 'yeh meri family', 'cubicles', 'flames', 'hostel daze', 'chacha vidhayak hain humare', 'pushpavalli', 'afsos', 'ok computer', 'sunflower', 'tandav', 'breathe', 'undekhi'],
  },
  {
    id: 'dp_indie_artist',
    packId: 'desi-pop',
    category: 'Music',
    question: 'Name an Indian indie, hip-hop, or DHH artist',
    hint: 'Skip Arijit, Divine, and Prateek Kuhad!',
    timeLimitSec: 30,
    commonAnswers: ['arijit singh', 'divine', 'prateek kuhad', 'anuv jain', 'seedhe maut', 'krsna', 'raftaar', 'badshah', 'honey singh', 'diljit dosanjh', 'ap dhillon', 'king'],
    midAnswers: ['ritviz', 'when chai met toast', 'the local train', 'lifafa', 'peter cat recording co', 'mc stan', 'emiway', 'talha anjum', 'hanumankind', 'karan aujla', 'nucleya', 'mitraz', 'zaeden'],
    rareAnswers: ['bharat chauhan', 'karun', 'nanku', 'udbhav', 'yashraj', 'chardiwari', 'chaar diwaari', 'dhanji', 'siege', 'rawab', 'parvaaz', 'bloodywood', 'parekh and singh', 'begum', 'taba chake', 'oes', 'ooze', 'mali', 'kamakshi khanna', 'kavya', 'arivu', 'brodha v', 'smokey the ghost', 'prabh deep', 'frappe ash', 'encore abj', 'calm', 'yungsta', 'bella', 'gravity', 'panther', 'f8l', 'pcrc'],
  },
  // Premium Pack: Street Food
  {
    id: 'sf_regional',
    packId: 'street-food',
    category: 'Street Food',
    question: 'Name a famous Indian street food dish',
    hint: 'Pani puri, vada pav, momos = normie surface!',
    timeLimitSec: 30,
    commonAnswers: ['pani puri', 'golgappa', 'vada pav', 'samosa', 'momos', 'chaat', 'pav bhaji', 'chole bhature', 'dosa', 'bhel puri', 'aloo tikki', 'jalebi'],
    midAnswers: ['dabeli', 'kathi roll', 'sev puri', 'dahi puri', 'ragda pattice', 'kachori', 'poha', 'misal pav', 'chole kulche', 'ram laddu', 'pakora', 'frankie', 'egg roll'],
    rareAnswers: ['litti chokha', 'jhalmuri', 'ghugni', 'puchka', 'poha jalebi', 'indori poha', 'dal baati', 'mirchi vada', 'pyaaz kachori', 'bhutta', 'daulat ki chaat', 'bedmi poori', 'nagori halwa', 'tunday kabab', 'galouti kebab', 'basket chaat', 'chura matar', 'tamatar chaat', 'punugulu', 'mirchi bajji', 'kothu parotta', 'atho', 'sundal', 'maddur vada', 'mangalore buns', 'goli baje', 'churmuri', 'girmit', 'akki roti', 'locho', 'surti locho', 'khaman', 'fafda', 'handvo', 'bhungara bataka', 'kothimbir vadi', 'sabudana vada', 'thalipeeth', 'siddu', 'thukpa', 'laphing', 'shaphaley', 'pitha'],
  },
  // Premium Pack: Brainrot
  {
    id: 'br_meme',
    packId: 'internet-brainrot',
    category: 'Internet Lore',
    question: 'Name a classic Indian meme, viral phrase, or internet trend',
    hint: 'Skip "Moye Moye" and "Elvish Bhai" — go deeper!',
    timeLimitSec: 30,
    commonAnswers: ['moye moye', 'elvish bhai', 'binod', 'rasode mein kaun tha', 'pawri ho rahi hai', 'system', 'systumm', 'khatam tata bye bye', 'ye bik gayi hai gormint', 'baigan', 'aayein'],
    midAnswers: ['puneet superstar', 'lord puneet', 'chai pee lo', 'bohot hard', 'mirzapur', 'dekh raha hai binod', 'hera pheri', 'baburao', 'paisa hi paisa', 'kya karu main mar jau', 'bade harami ho beta'],
    rareAnswers: ['land kara de', '100 200 jyada lele', 'bhai ne bola karne ka', 'control uday', 'choti bachi ho kya', 'gaddari korbe', 'bhupendra jogi', 'just looking like a wow', 'chin tapak dam dam', 'so beautiful so elegant', 'abhi maza aayega na bhidu', 'jaldi bol kal subah panvel nikalna hai', 'thala for a reason', 'gajab beizzati hai', 'maza aaya', 'waah bete mauj kardi', 'heavy driver', 'tumse na ho payega', 'kya gunda banega re tu', 'ek second', 'ye kya ho raha hai'],
  },
];

export const PARTY_BOMB_PROMPTS: string[] = [
  'Name a Bollywood movie title with 1 word',
  'Name an Indian train station or metro line',
  'Name something you always find in an Indian mom’s kitchen',
  'Name a famous Indian cricketer',
  'Name an excuse to skip a weekend plan',
  'Name a street food dish under ₹50',
  'Name a 2000s Indian TV show or ad jingle',
  'Name an Indian state or union territory',
  'Name something that drains your phone battery fast',
  'Name a weirdly specific side quest someone would pay ₹500 for',
  'Name a song everyone sings at Indian weddings',
  'Name an app you open 20 times a day for no reason',
];

export function getTodayDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/** Deterministic daily number (#1, #2, ...) since launch epoch */
export function getDailyIssueNumber(dayKey = getTodayDayKey()): number {
  const epoch = new Date('2026-12-01T00:00:00Z').getTime();
  const cur = new Date(`${dayKey}T00:00:00Z`).getTime();
  return Math.max(1, Math.floor((cur - epoch) / (24 * 60 * 60 * 1000)) + 1);
}

export function getPromptsForPack(packId: string, dayKey = getTodayDayKey()): DivePrompt[] {
  if (packId !== 'daily') {
    const matching = DIVE_PROMPT_BANK.filter((p) => p.packId === packId);
    // Pad with daily prompts if pack has fewer than 5 so every session is a crisp 5-round dive
    const extra = DIVE_PROMPT_BANK.filter((p) => p.packId === 'daily');
    return [...matching, ...extra].slice(0, 5);
  }
  const dailyPool = DIVE_PROMPT_BANK.filter((p) => p.packId === 'daily');
  // Deterministic daily rotation
  const seed = Array.from(dayKey).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
  const rotated: DivePrompt[] = [];
  for (let i = 0; i < Math.min(5, dailyPool.length); i++) {
    rotated.push(dailyPool[(seed + i) % dailyPool.length]!);
  }
  return rotated;
}

export function normalizeDiveAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

export interface ScoredDiveAnswer {
  normalized: string;
  depthMeters: number;
  rarityTier: RarityTier;
  rarityPercent: number;
  tierLabel: string;
  tierEmoji: string;
  commentary: string;
  crowdTop: Array<{ answer: string; percent: number }>;
}

/**
 * Evaluates a player's answer against both curated frequency buckets and
 * real crowd counts from Turso. Rarer valid answers sink deeper!
 */
export function scoreDiveAnswer(
  prompt: DivePrompt,
  rawAnswer: string,
  crowdSameCount = 0,
  crowdTotalCount = 0
): ScoredDiveAnswer {
  const normalized = normalizeDiveAnswer(rawAnswer);

  // Reject empty or 1-char gibberish
  if (normalized.length < 2) {
    return {
      normalized,
      depthMeters: 0,
      rarityTier: 'surface',
      rarityPercent: 100,
      tierLabel: 'WIPEOUT',
      tierEmoji: '💨',
      commentary: 'Too short! Give us a real answer to plunge.',
      crowdTop: [],
    };
  }

  const matches = (list: string[]) =>
    list.some((item) => item === normalized || normalized.includes(item) || item.includes(normalized));

  let baseDepth = 1850;
  let baseRarityPct = 14;

  if (matches(prompt.commonAnswers)) {
    baseDepth = 380 + (normalized.length % 4) * 75;
    baseRarityPct = 36 + (normalized.length % 12);
  } else if (matches(prompt.midAnswers)) {
    baseDepth = 1650 + (normalized.length % 5) * 140;
    baseRarityPct = 14 + (normalized.length % 9);
  } else if (matches(prompt.rareAnswers)) {
    baseDepth = 4350 + (normalized.length % 6) * 135;
    baseRarityPct = 1 + (normalized.length % 4);
  } else {
    // Creative / hyper-specific / niche answer not in common list:
    // reward multi-word specificity while keeping gibberish bounded
    const hasVowel = /[aeiou]/.test(normalized);
    if (!hasVowel || normalized.length > 48) {
      baseDepth = 250;
      baseRarityPct = 85;
    } else {
      const wordBonus = Math.min(2, normalized.split(' ').length - 1) * 420;
      const hashVariance = Array.from(normalized).reduce((a, c) => a + c.charCodeAt(0), 0) % 780;
      baseDepth = 3100 + wordBonus + hashVariance;
      baseRarityPct = Math.max(1, 9 - Math.floor((wordBonus + hashVariance) / 220));
    }
  }

  // Blend with live crowd frequency when enough players have submitted
  if (crowdTotalCount >= 5) {
    const crowdPct = Math.round(((crowdSameCount + 1) / (crowdTotalCount + 1)) * 100);
    baseRarityPct = Math.max(1, Math.min(99, Math.round(baseRarityPct * 0.55 + crowdPct * 0.45)));
    if (crowdPct > 25) baseDepth = Math.min(baseDepth, 950);
    if (crowdPct <= 5 && baseDepth >= 2800) baseDepth = Math.min(5400, baseDepth + 450);
  }

  let rarityTier: RarityTier = 'surface';
  let tierLabel = 'SURFACE NORMIE';
  let tierEmoji = '🟩';
  let commentary = 'Classic crowd pick — safe, warm, and way too popular.';

  if (baseDepth >= 4600) {
    rarityTier = 'one_in_ajeeb';
    tierLabel = 'ONE IN AN AJEEB';
    tierEmoji = '🟪';
    commentary = 'UNHINGED GENIUS! You sank straight to the abyss floor.';
  } else if (baseDepth >= 3400) {
    rarityTier = 'abyss';
    tierLabel = 'ABYSS DIVER';
    tierEmoji = '🟥';
    commentary = 'Deep cut! Barely anyone thinks like you.';
  } else if (baseDepth >= 2000) {
    rarityTier = 'midnight';
    tierLabel = 'SPICY WEIRDO';
    tierEmoji = '🟧';
    commentary = 'Solid niche pull — comfortably below the normie line.';
  } else if (baseDepth >= 1000) {
    rarityTier = 'twilight';
    tierLabel = 'TWILIGHT ZONE';
    tierEmoji = '🟨';
    commentary = 'Not basic, not feral — right in the middle.';
  }

  return {
    normalized,
    depthMeters: Math.round(baseDepth),
    rarityTier,
    rarityPercent: baseRarityPct,
    tierLabel,
    tierEmoji,
    commentary,
    crowdTop: [],
  };
}
