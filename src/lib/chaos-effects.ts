import type { SoundEffect } from './sound';

export type ChaosVisualMode =
  | 'quake'
  | 'disco'
  | 'flip'
  | 'invert'
  | 'matrix'
  | 'sepia'
  | 'barrel'
  | 'zoom'
  | 'crt'
  | 'thermal'
  | 'mirror'
  | 'blur_pulse'
  | 'baddie_flash'
  | 'neon_overdrive'
  | 'wobble_storm';

export interface ChaosButtonEffect {
  index: number; // 1..105
  title: string;
  headline: string;
  visual: ChaosVisualMode;
  emojis: string[];
  sfx: SoundEffect;
  durationMs: number;
}

const VISUAL_ROTATION: ChaosVisualMode[] = [
  'quake',
  'disco',
  'flip',
  'invert',
  'matrix',
  'barrel',
  'thermal',
  'crt',
  'baddie_flash',
  'mirror',
  'zoom',
  'sepia',
  'neon_overdrive',
  'wobble_storm',
  'blur_pulse',
];

const EMOJI_SETS: string[][] = [
  ['🦑', '⚡', '🔥', '💸'],
  ['🥟', '🫖', '🌶️', '🍛'],
  ['💅', '✨', '💖', '👑'],
  ['💣', '💥', '🚨', '☢️'],
  ['🪩', '🕺', '🌈', '🎵'],
  ['👀', '👁️', '🧠', '👾'],
  ['🐦', '🛸', '👽', '🌙'],
  ['🤡', '🎪', '🎲', '🃏'],
  ['💻', '🐛', '☕', '🔋'],
  ['🏆', '🥇', '💎', '🚀'],
];

const SFX_ROTATION: SoundEffect[] = ['stamp', 'reveal', 'whoosh', 'coin', 'pop', 'error'];

/**
 * 105 genuinely distinct, collectible DO NOT PRESS button stunts!
 * Pressing 100 times unlocks every single effect in the Chaos Codex.
 */
const EFFECT_SCRIPTS: Array<[string, string]> = [
  ['Chaos Quake', '⚠️ YOU WERE LITERALLY TOLD NOT TO PRESS IT. EARTHQUAKE DEPLOYED!'],
  ['Disco Rave', '🪩 DISCO RAVE MODE! YOUR BOSS THINKS YOU ARE WORKING ON EXCEL.'],
  ['Australian Flip', '🙃 AUSTRALIAN DIMENSION ACTIVATED — FLIPPING GRAVITY BACK SOON!'],
  ['X-Ray Negative', '🩻 X-RAY VISION ON! WE CAN SEE YOUR UNFINISHED SIDE PROJECTS.'],
  ['Matrix Hacker', '🟩 WELCOME TO THE AJEEB MATRIX. CHAI IS THE ONLY REALITY.'],
  ['360 Barrel Roll', '🌀 DO A BARREL ROLL! THE WHOLE INTERNET JUST SPUN.'],
  ['Thermal Heatwave', '🌡️ THERMAL SCAN COMPLETE: 99.8% PURE UNHINGED ENERGY DETECTED.'],
  ['1995 CRT Mode', '📺 WELCOME BACK TO DOORDARSHAN 1995. ADJUST YOUR ANTENNA.'],
  ['Super Baddie Flash', '💅 SUPER BADDIE OVERRIDE! MAIN CHARACTER SYNDROME +1000%.'],
  ['Mirror Dimension', '🪞 MIRROR DIMENSION! TRY READING THIS BACKWARDS, COWARD.'],
  ['Hyper Zoom', '🔍 ENHANCE! ENHANCE! STILL NO SIGN OF NORMALCY HERE.'],
  ['Vintage Sepia', '📜 ARCHIVED IN THE NATIONAL MUSEUM OF TERRIBLE IDEAS (1894).'],
  ['Neon Overdrive', '⚡ NEON OVERDRIVE! YOUR RETINAS SIGNED THE TERMS OF SERVICE.'],
  ['Jello Physics', '🍮 GRAVITY REPLACED WITH JELLO. EVERYTHING IS WOBBLING NOW.'],
  ['Fever Dream Blur', '🌀 3AM FEVER DREAM PULSE — DRINK WATER IMMEDIATELY.'],
  ['Samosa Shower', '🥟 EMERGENCY SAMOSA AIRDROP! CHUTNEY SOLD SEPARATELY.'],
  ['Pigeon Takeover', '🐦 BREAKING: TRAFFIC PIGEON ELECTED CEO OF AJEEB.LOL.'],
  ['Chai Alert', '🫖 MANDATORY CUTTING CHAI BREAK IN 3... 2... 1...'],
  ['Wallet Tickle', '💸 MANIFESTING A RANDOM ₹500 BOUNTY INTO YOUR UPI TODAY.'],
  ['Squid Invasion', '🦑 ABYSSAL SQUIDS HAVE BREACHED THE HOMEPAGE!'],
  ['Wifi Ghost', '📡 YOUR WIFI ROUTER JUST SIGHED IN DISAPPOINTMENT.'],
  ['Delulu Boost', '✨ DELULU LEVEL UPGRADED TO ENTERPRISE TIER.'],
  ['Zero Impulse Control', '🚨 23 PRESSES? YOUR IMPULSE CONTROL IS OFFICIALLY MISSING.'],
  ['Brainrot Beam', '🧠 ZAPPING BORING THOUGHTS OUT OF YOUR FRONTAL LOBE...'],
  ['25% Codex Milestone', '🏆 MILESTONE #25! YOU ARE OFFICIALLY A REPEAT OFFENDER.'],
  ['Spice Overload', '🌶️ EXTRA MIRCHI MODE! HANDLE WITH CAUTION.'],
  ['UFO Abduction', '🛸 ALIENS JUST SCANNED THIS SITE AND LEFT A 5-STAR REVIEW.'],
  ['Glitch Storm', '👾 REALITY.EXE HAS STOPPED RESPONDING. KEEP PRESSING.'],
  ['Baddie Crown', '👑 CROWN DROPPED. PICK IT UP AND POST A WILD TASK.'],
  ['Alarm Prank', '⏰ FAKE MONDAY 9AM ALARM TRIGGERED. JUST KIDDING, RELAX.'],
  ['Sarcasm Overload', '🙄 WOW, ANOTHER PRESS. GROUND-BREAKING JOURNALISM.'],
  ['Confetti Riot', '🎉 CONFETTI RIOT! SOMEONE CALL THE CLEANUP CREW.'],
  ['Midnight Maggi', '🍜 IT IS LEGALLY MAGGI O-CLOCK SOMEWHERE IN INDIA.'],
  ['Drama Filter', '🎬 BOLLYWOOD WIND MACHINE ACTIVATED IN SLOW MOTION.'],
  ['Secret Society', '🕵️ YOU JUST ACCIDENTALLY JOINED THE AJEEB ILLUMINATI.'],
  ['Pixel Panic', '🕹️ ARCADE OVERCLOCK! INSERT ₹199 TO CONTINUE.'],
  ['Auto Rickshaw Drift', '🛺 TOKYO DRIFT: BANDRA AUTO-RICKSHAW EDITION.'],
  ['Cursed Fortune', '🔮 FORTUNE COOKIE: YOUR NEXT WEIRD IDEA WILL GO VIRAL.'],
  ['Laser Lightshow', '🌈 UNNECESSARY LASER LIGHTSHOW DEPLOYED FOR FREE.'],
  ['40-Press Club', '🔥 40 PRESSES! MOST HUMANS QUIT AT 6. YOU ARE BUILT DIFFERENT.'],
  ['Vibe Check', '✅ VIBE CHECK PASSED WITH SUSPICIOUSLY HIGH CHAOS SCORES.'],
  ['Clown Car', '🤡 14 CLOWNS JUST EXITED THIS BUTTON AT ONCE.'],
  ['Moon Gravity', '🌙 LOW GRAVITY ENABLED. DO NOT FLOAT OFF THE SCREEN.'],
  ['Battery Drain Gag', '🔋 FAKE BATTERY WARNING: 1% NORMALITY REMAINING.'],
  ['Spice Girl Energy', '💅 EXTRA BADDIE SPARKLE BLAST! SLAYING THE DOM TREE.'],
  ['Keyboard Cat', '🐱 IMAGINARY KEYBOARD CAT IS PLAYING YOUR THEME SONG.'],
  ['Tax Evasion Joke', '📉 REMINDER: CHAOS POINTS ARE 100% TAX-EXEMPT.'],
  ['Plot Twist', '🌀 PLOT TWIST: THE BUTTON HAS BEEN PRESSING YOU THIS WHOLE TIME.'],
  ['Halfway Tease', '⚡ 49 DOWN! ONE MORE PRESS FOR THE GOLDEN 50TH EFFECT...'],
  ['HALFWAY LEGEND #50', '🏆 50/100 UNLOCKED! HALFWAY TO ABSOLUTE AJEEB ENLIGHTENMENT!'],
  ['Ghost Pepper', '🔥 SCORING 1,000,000 SCOVILLE UNITS OF PURE WEIRDNESS.'],
  ['Time Warp', '⏳ YOU JUST TRAVELED 0.4 SECONDS INTO THE FUTURE.'],
  ['Kalesh Detector', '📡 KALESH RADAR PINGING AT MAXIMUM SENSITIVITY.'],
  ['Meme Economy', '📈 AJEEB MEME STOCKS JUST PUMPED +4200% ON THIS CLICK.'],
  ['Secret Boss', '👾 MINI-BOSS APPEARED: DEFEAT HIM BY PRESSING AGAIN.'],
  ['Biryani Debate', '🍛 ELAICHI IN BIRYANI DETECTED. DEPLOYING EMERGENCY RAVE.'],
  ['Zero Sleep Club', '🦉 CERTIFIED 2AM SCROLLING CHAMPION BADGE MINTED.'],
  ['Laser Eyes', '👀 LASER EYES CHARGED! TARGETING BORING CORPORATE WEBSITES.'],
  ['Disco Samosa', '🥟🪩 A DISCO SAMOSA JUST BLESSED YOUR BROWSER CACHE.'],
  ['60-Press Frenzy', '🚀 60 EFFECTS UNLOCKED! YOUR THUMB NEEDS A SPONSORSHIP.'],
  ['Gravity Glitch', '🙃 WHOOPS! DROPPED THE CSS GRAVITY MODULE AGAIN.'],
  ['Main Character', '🎬 CAMERA 1 ZOOMING IN. SAY SOMETHING ICONIC.'],
  ['Chai Overflow', '🫖 TEA SPILLED ALL OVER THE SERVER LOGS.'],
  ['Cyberpunk Pune', '🌃 WELCOME TO CYBERPUNK PUNE 2099.'],
  ['Ransom Note', '✂️ WE STOLE YOUR BOREDOM AND WE ARE NOT GIVING IT BACK.'],
  ['Mystery Ping', '🔔 SOMEONE SOMEWHERE JUST GOT A WILDER IDEA THAN YOU.'],
  ['Feral Mode', '🐺 FERAL GOBLIN ENERGY ACTIVATED FOR 4 SECONDS.'],
  ['Rainbow Melt', '🌈 CSS GRADIENT MELTDOWN! STAND BACK!'],
  ['Nice Number', '😏 PRESS #69. NO COMMENT. MOVING ON.'],
  ['70-Press Wizard', '🧙‍♂️ 70 PRESSES! YOU NOW HOLD A PHD IN BUTTONOLOGY.'],
  ['Siren Blast', '🚨 WEE-WOO! FUN POLICE BLOCKED AT THE FIREWALL.'],
  ['Hologram Mode', '💎 HOLOGRAPHIC FOIL ENGAGED ACROSS THE TIMELINE.'],
  ['Bollywood Lightning', '⚡ DHUM TANA NANA! DRAMATIC LIGHTNING FLASH!'],
  ['Cursor Party', '🪩 YOUR CURSOR IS NOW OFFICIALLY THE LIFE OF THE PARTY.'],
  ['75% CHAOS TITAN', '👑 75/100! THREE-QUARTERS OF THE CHAOS CODEX CONQUERED!'],
  ['Glitch Pigeon', '🐦👾 A GLITCHED PIGEON JUST DELIVERED YOUR NEXT QUEST.'],
  ['Acid Rain', '🍋 ACID LIME STORM! BRING AN UMBRELLA.'],
  ['Overcaffeinated', '☕ 6 ESPRESSOS DEEP — SCREEN VIBRATING AT 120HZ.'],
  ['Dimension Hop', '🌀 HOPPED INTO EARTH-616 WHERE EVERY TASK PAYS DOUBLE.'],
  ['80-Press Maniac', '🔥 80 PRESSES! SCREEN-RECORD THIS RIGHT NOW.'],
  ['Baddie Alert', '💅 BADDIE ENERGY EXCEEDING SAFE OPERATING LIMITS.'],
  ['Forbidden Sauce', '🌶️ UNLOCKED THE SECRET CHUTNEY RECIPE (REDACTED).'],
  ['Cosmic Squid', '🦑🌌 THE COSMIC SQUID APPROVES OF YOUR DEDICATION.'],
  ['Pixel Quake', '💥 SUB-PIXEL EARTHQUAKE! HOLD ONTO YOUR SCROLLBAR.'],
  ['85% Almost There', '🏁 85/100! ONLY 15 MORE TO BREAK THE ENTIRE MATRIX!'],
  ['Turbo Spin', '🌀 TURBO BARREL ROLL — SEATBELTS MANDATORY.'],
  ['Midnight Masala', '🍜 EXTRA MASALA PACKET FOUND IN THE SOURCE CODE.'],
  ['Chaos Certificate', '📜 PRINTING YOUR OFFICIAL UNHINGED CITIZENSHIP...'],
  ['Neon Ghost', '👻 A NEON GHOST JUST LIKED YOUR LAST IDEA.'],
  ['90-PRESS ROYALTY', '👑 90/100! SINGLE DIGITS LEFT TO LEGENDARY STATUS!'],
  ['Countdown 9', '⏳ 9 PRESSES LEFT UNTIL THE 100TH SECRET...'],
  ['Countdown 8', '⏳ 8 LEFT! THE SERVERS ARE SWEATING.'],
  ['Countdown 7', '⏳ 7 LEFT — LIKE OUR 7-DAY TASK LIFECYCLE!'],
  ['Countdown 6', '⏳ 6 LEFT! DO NOT STOP NOW!'],
  ['Countdown 5', '⏳ 5 LEFT! CHAOS REACTOR AT 95% CAPACITY!'],
  ['Countdown 4', '⏳ 4 LEFT! WARNING: EXTREME AJEEBNESS IMMINENT!'],
  ['Countdown 3', '⏳ 3 LEFT! BRACE FOR IMPACT!'],
  ['Countdown 2', '⏳ 2 LEFT! ONE MORE AFTER THIS!'],
  ['Countdown 1', '⏳ 99/100!! PRESS ONE MORE TIME FOR THE 100TH EFFECT!!'],
  ['🏆 THE 100TH EFFECT', '👑💥 100/100 CONQUERED!! YOU ARE OFFICIALLY THE SUPREME AJEEB OVERLORD! SCREENSHOT THIS!'],
  ['Bonus #101: Beyond 100', '👾 WAIT — YOU KEPT PRESSING PAST 100?! RESPECT.'],
  ['Bonus #102: Infinite Loop', '♾️ YOU BROKE THE LIMIT. WE ARE NAMING A SQUID AFTER YOU.'],
  ['Bonus #103: Secret Dev Note', '💻 HI FROM THE CODEBASE. GO POST A TASK NOW LOL.'],
  ['Bonus #104: Ultimate Baddie', '💅✨ BONUS BADDIE OVERDRIVE UNLOCKED!'],
  ['Bonus #105: Eternal Chaos', '🦑🔥 ETERNAL CHAOS MODE — EVERY PRESS LOOPS THE FULL 105-EFFECT VAULT!'],
];

export const CHAOS_EFFECTS: ChaosButtonEffect[] = EFFECT_SCRIPTS.map(([title, headline], idx) => ({
  index: idx + 1,
  title,
  headline,
  visual: VISUAL_ROTATION[idx % VISUAL_ROTATION.length]!,
  emojis: EMOJI_SETS[idx % EMOJI_SETS.length]!,
  sfx: SFX_ROTATION[idx % SFX_ROTATION.length]!,
  durationMs: idx === 99 ? 6500 : VISUAL_ROTATION[idx % VISUAL_ROTATION.length] === 'flip' ? 3200 : 4200,
}));

export const TOTAL_CHAOS_EFFECTS = CHAOS_EFFECTS.length;

export function getChaosEffect(pressNumber: number): ChaosButtonEffect {
  const safeIdx = Math.max(0, (pressNumber - 1) % CHAOS_EFFECTS.length);
  return CHAOS_EFFECTS[safeIdx]!;
}
