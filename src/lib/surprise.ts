export interface SurprisePrompt {
  key: string;
  title: string;
  description: string;
  categorySlug: string;
  suggestedType: 'free' | 'paid';
  estimatedTime: string;
  vibe: string;
  locationMode: 'remote' | 'in_person' | 'hybrid';
}

export const SURPRISE_PROMPTS: SurprisePrompt[] = [
  {
    key: 'song-blind',
    title: 'Listen to a song you have never heard before',
    description: 'Pick a country you have never visited, search its top indie track from 2019, and listen to the whole thing without skipping.',
    categorySlug: 'weird-and-random',
    suggestedType: 'free',
    estimatedTime: '4 min',
    vibe: 'Chill Discovery',
    locationMode: 'remote',
  },
  {
    key: 'cafe-explorer',
    title: 'Find someone to explore a hidden café with',
    description: 'Pick a neighborhood café with under 50 reviews and invite a fellow KuchBhi human for an opt-in, mutually agreed filter coffee mission.',
    categorySlug: 'social-experiences',
    suggestedType: 'free',
    estimatedTime: '90 min',
    vibe: 'Social Quest',
    locationMode: 'in_person',
  },
  {
    key: 'five-min-draw',
    title: 'Draw your current mood in 5 minutes flat',
    description: 'No erasing, no perfectionism. Ballpoint pen on receipt paper works best. Post a photo challenge and dare someone to top it.',
    categorySlug: 'creative-challenges',
    suggestedType: 'free',
    estimatedTime: '5 min',
    vibe: 'Chaos Art',
    locationMode: 'remote',
  },
  {
    key: 'golden-hour-frame',
    title: 'Complete a single-color photography walk',
    description: 'Go outside for 20 minutes and take 5 photos where the same loud color (red, yellow, or teal) dominates every frame.',
    categorySlug: 'photography',
    suggestedType: 'free',
    estimatedTime: '20 min',
    vibe: 'Street Eye',
    locationMode: 'in_person',
  },
  {
    key: 'weird-movie-night',
    title: 'Watch a cult movie from outside your comfort zone',
    description: 'Pick a film rated above 7.2 with fewer than 5,000 reviews. Make popcorn. Rate it strictly out of 10 samosas.',
    categorySlug: 'entertainment',
    suggestedType: 'free',
    estimatedTime: '2 hrs',
    vibe: 'Weekend Drop',
    locationMode: 'remote',
  },
  {
    key: 'voice-note-pitch',
    title: 'Invent a terrible startup idea in 60 seconds',
    description: 'Think of the most absurd app nobody asked for, give it a fake seed round valuation, and pitch it to a friend like you mean it.',
    categorySlug: 'weird-and-random',
    suggestedType: 'free',
    estimatedTime: '3 min',
    vibe: 'Unhinged Fun',
    locationMode: 'remote',
  },
  {
    key: 'street-food-duel',
    title: 'Hunt the best ₹50 street snack within 2 km',
    description: 'Ask a local shopkeeper for their personal off-menu favorite. Try it, review it brutally honestly, and map the spot.',
    categorySlug: 'food-and-travel',
    suggestedType: 'free',
    estimatedTime: '30 min',
    vibe: 'Taste Quest',
    locationMode: 'in_person',
  },
  {
    key: 'boardgame-lobby',
    title: 'Host a zero-stakes co-op gaming lobby',
    description: 'Grab 2–4 players for a chaotic hour of Overcooked, Gartic Phone, or chess blindfolded. Loser writes a haiku.',
    categorySlug: 'gaming',
    suggestedType: 'free',
    estimatedTime: '45 min',
    vibe: 'Squad Up',
    locationMode: 'remote',
  },
];
