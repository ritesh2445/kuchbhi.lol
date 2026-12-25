import { getDb } from '../src/db/client';
import { migrateDatabase } from '../src/db/schema';
import { hashPassword } from '../src/lib/crypto';
import { PUBLIC_LIFECYCLE_MS } from '../src/lib/lifecycle';

async function main() {
  const db = getDb();
  await migrateDatabase(db);
  const now = new Date();
  const nowIso = now.toISOString();

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@kuchbhi.lol';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'KuchBhiAdmin!2026';

  const users = [
    {
      id: 'usr_seed_admin',
      email: adminEmail,
      password: adminPassword,
      role: 'super_admin',
      username: 'kuchbhi_admin',
      displayName: 'KuchBhi HQ',
      bio: 'Keeping the 7-day drops weird, safe, and chaos-calibrated.',
      city: 'Bengaluru',
      region: 'Karnataka',
      interests: ['Community', 'Product', 'Weird Quests'],
      skills: ['Moderation', 'Operations'],
      datingOptIn: 0,
    },
    {
      id: 'usr_seed_ananya',
      email: 'ananya.demo@kuchbhi.lol',
      password: 'DemoUser!2026',
      role: 'user',
      username: 'ananya_shots',
      displayName: 'Ananya Rao',
      bio: '35mm film hoarder, filter-coffee snob, always down for a golden-hour walk.',
      city: 'Mumbai',
      region: 'Maharashtra',
      interests: ['Photography', 'Cafés', 'Indie Cinema', 'Vinyl'],
      skills: ['Portrait Photography', 'Color Grading', 'Lightroom'],
      datingOptIn: 1,
    },
    {
      id: 'usr_seed_kabir',
      email: 'kabir.demo@kuchbhi.lol',
      password: 'DemoUser!2026',
      role: 'user',
      username: 'kabir_builds',
      displayName: 'Kabir Mehta',
      bio: 'Ships tiny cursed web apps at 2am. Will trade code reviews for momos.',
      city: 'Bengaluru',
      region: 'Karnataka',
      interests: ['Technology', 'Gaming', 'Street Food', 'Memes'],
      skills: ['Next.js', 'UI Roasting', 'Figma'],
      datingOptIn: 0,
    },
    {
      id: 'usr_seed_meera',
      email: 'meera.demo@kuchbhi.lol',
      password: 'DemoUser!2026',
      role: 'user',
      username: 'meera_chaos',
      displayName: 'Meera Joshi',
      bio: 'Zine maker, board-game shark, and professional side-quest starter.',
      city: 'Pune',
      region: 'Maharashtra',
      interests: ['Creative Challenges', 'Board Games', 'Thrift', 'Music'],
      skills: ['Illustration', 'Zine Layout', 'Copywriting'],
      datingOptIn: 1,
    },
  ];

  for (const u of users) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO users
            (id, email, email_verified_at, password_hash, role, status, age_verified_18_plus, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'active', 1, ?, ?)`,
      args: [u.id, u.email, nowIso, hashPassword(u.password), u.role, nowIso, nowIso],
    });
    await db.execute({
      sql: `INSERT OR IGNORE INTO user_profiles
            (user_id, username, display_name, bio, location_city, location_region, location_country,
             interests_json, skills_json, dating_opt_in, avg_rating, review_count, completed_tasks_count,
             reputation_score, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'IN', ?, ?, ?, 4.8, 3, 4, 140, ?, ?)`,
      args: [
        u.id,
        u.username,
        u.displayName,
        u.bio,
        u.city,
        u.region,
        JSON.stringify(u.interests),
        JSON.stringify(u.skills),
        u.datingOptIn,
        nowIso,
        nowIso,
      ],
    });
  }

  const plusDays = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
  const maxExp = new Date(now.getTime() + PUBLIC_LIFECYCLE_MS).toISOString();

  const tasks = [
    {
      id: 'tsk_seed_roast',
      creatorId: 'usr_seed_kabir',
      categoryId: 'cat-tech',
      title: 'Brutally roast my landing page in a 3-min video',
      description: 'Built a weird habit tracker for procrastinators. Need someone funny and sharp to screen-record a honest 3-minute UX + copy roast without mercy.',
      requirements: 'Share an unlisted Loom/Drive link with at least 5 concrete fixes.',
      taskType: 'paid',
      rewardMinor: 120000,
      locationMode: 'remote',
      city: 'Bengaluru',
      region: 'Karnataka',
      featured: 1,
      consent: 0,
      expiresAt: plusDays(6.5),
      apps: 4,
      views: 89,
    },
    {
      id: 'tsk_seed_film',
      creatorId: 'usr_seed_ananya',
      categoryId: 'cat-photo',
      title: 'Golden-hour Bandra street photo buddy + film swap',
      description: 'Looking for one photographer who shoots phone or film to walk Bandra West lanes for 90 minutes, shoot 10 candid frames, and swap prints next week.',
      requirements: 'Meet at a public café first. Send 3 sample frames after the walk.',
      taskType: 'free',
      rewardMinor: 0,
      locationMode: 'in_person',
      city: 'Mumbai',
      region: 'Maharashtra',
      featured: 1,
      consent: 0,
      expiresAt: plusDays(5),
      apps: 3,
      views: 74,
    },
    {
      id: 'tsk_seed_doodle',
      creatorId: 'usr_seed_meera',
      categoryId: 'cat-creative',
      title: 'Design a cursed masala chai sticker pack (4 stickers)',
      description: 'We are printing limited slap stickers for an indie zine stall. Need 4 bold, chaotic vector doodles involving cutting chai, traffic pigeons, and late deadlines.',
      requirements: 'High-res transparent PNGs + editable SVG.',
      taskType: 'paid',
      rewardMinor: 250000,
      locationMode: 'remote',
      city: 'Pune',
      region: 'Maharashtra',
      featured: 1,
      consent: 0,
      expiresAt: maxExp,
      apps: 6,
      views: 132,
    },
    {
      id: 'tsk_seed_weird_alarm',
      creatorId: 'usr_seed_kabir',
      categoryId: 'cat-weird-random',
      title: 'Record the most dramatic 15-sec alarm tone ever',
      description: 'My phone alarm stopped working on my brain. Need a theatrical movie-trailer voice telling me to wake up and drink water before my manager Slack pings.',
      requirements: 'Clean MP3/WAV recording, no background noise, 100% original voice.',
      taskType: 'paid',
      rewardMinor: 50000,
      locationMode: 'remote',
      city: 'Bengaluru',
      region: 'Karnataka',
      featured: 0,
      consent: 0,
      expiresAt: plusDays(4),
      apps: 9,
      views: 210,
    },
    {
      id: 'tsk_seed_cafe_list',
      creatorId: 'usr_seed_meera',
      categoryId: 'cat-food-travel',
      title: 'Build my Sunday 4-stop Old Delhi veg street food crawl',
      description: 'Landing in Delhi with exactly 6 hours and zero tourist traps allowed. Map 4 walkable spots with exact dish names and peak times.',
      requirements: 'Short Google Maps list + one-line verdict for each stop.',
      taskType: 'paid',
      rewardMinor: 80000,
      locationMode: 'remote',
      city: 'New Delhi',
      region: 'Delhi',
      featured: 0,
      consent: 0,
      expiresAt: plusDays(3.2),
      apps: 2,
      views: 48,
    },
    {
      id: 'tsk_seed_boardgames',
      creatorId: 'usr_seed_meera',
      categoryId: 'cat-social',
      title: 'Need 2 players for Saturday Codenames + chai in Koregaon Park',
      description: 'We have a public café table booked for 5pm. No pros needed — just bring good banter and zero phone scrolling for two hours.',
      requirements: 'RSVP confirmed with mutually agreed public meetup venue.',
      taskType: 'free',
      rewardMinor: 0,
      locationMode: 'in_person',
      city: 'Pune',
      region: 'Maharashtra',
      featured: 0,
      consent: 0,
      expiresAt: plusDays(2.5),
      apps: 5,
      views: 64,
    },
    {
      id: 'tsk_seed_watchparty',
      creatorId: 'usr_seed_ananya',
      categoryId: 'cat-entertainment',
      title: 'Rate my chaotic 90s Bollywood double-feature lineup',
      description: 'Hosting a Sunday watch party and stuck between 4 absurdly fun movies. Drop your best pairing + snack combo challenge.',
      requirements: 'Pitch 2 movies and a 2-sentence theme explaining why they belong together.',
      taskType: 'free',
      rewardMinor: 0,
      locationMode: 'remote',
      city: 'Mumbai',
      region: 'Maharashtra',
      featured: 0,
      consent: 0,
      expiresAt: plusDays(6),
      apps: 7,
      views: 95,
    },
    {
      id: 'tsk_seed_chess',
      creatorId: 'usr_seed_kabir',
      categoryId: 'cat-gaming',
      title: 'Beat me in 3 chaotic Blitz chess games (loser buys coffee)',
      description: 'Hovering around 1100 Elo on Lichess. Looking for a fun evening sparring match with friendly trash talk in chat.',
      requirements: 'Send Lichess handle and agree on time control.',
      taskType: 'free',
      rewardMinor: 0,
      locationMode: 'remote',
      city: 'Bengaluru',
      region: 'Karnataka',
      featured: 0,
      consent: 0,
      expiresAt: plusDays(5.5),
      apps: 2,
      views: 41,
    },
    {
      id: 'tsk_seed_meetup',
      creatorId: 'usr_seed_ananya',
      categoryId: 'cat-dating',
      title: 'Opt-in bookstore browse + iced matcha in Colaba',
      description: 'Strictly consent-first, daylight public meetup! Browse indie paperbacks for 30 mins and pick a blind recommendation for each other.',
      requirements: 'Must be 18+ with dating opt-in enabled. Mutual agreement required before meeting.',
      taskType: 'free',
      rewardMinor: 0,
      locationMode: 'in_person',
      city: 'Mumbai',
      region: 'Maharashtra',
      featured: 0,
      consent: 1,
      expiresAt: plusDays(4.5),
      apps: 1,
      views: 53,
    },
    {
      id: 'tsk_seed_resume',
      creatorId: 'usr_seed_kabir',
      categoryId: 'cat-pro',
      title: 'Sharpen my product designer portfolio bio into 3 killer lines',
      description: 'My current bio sounds like a corporate press release. Make it punchy, human, and memorable without sounding cringe.',
      requirements: 'Provide 3 distinct tone options (bold, witty, minimal).',
      taskType: 'paid',
      rewardMinor: 150000,
      locationMode: 'remote',
      city: 'Hyderabad',
      region: 'Telangana',
      featured: 0,
      consent: 0,
      expiresAt: plusDays(6.8),
      apps: 3,
      views: 61,
    },
  ];

  for (const t of tasks) {
    await db.execute({
      sql: `INSERT OR IGNORE INTO tasks
            (id, creator_id, category_id, title, description, completion_requirements,
             task_type, reward_amount_minor, currency, location_mode, city, region, country,
             visibility, consent_required, age_gate_18_plus, status, is_featured, is_demo_seed,
             deadline_at, published_at, expires_at, applications_count, views_count, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, 'IN', 'public', ?, 1, 'active', ?, 1, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        t.id,
        t.creatorId,
        t.categoryId,
        t.title,
        t.description,
        t.requirements,
        t.taskType,
        t.rewardMinor,
        t.locationMode,
        t.city,
        t.region,
        t.consent,
        t.featured,
        t.expiresAt,
        nowIso,
        t.expiresAt,
        t.apps,
        t.views,
        nowIso,
        nowIso,
      ],
    });
  }

  console.log('Seed complete! Demo tasks are flagged with is_demo_seed = 1.');
  console.log(`Admin login: ${adminEmail} / ${adminPassword}`);
  db.close();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
