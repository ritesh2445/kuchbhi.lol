import type { Client } from '@libsql/client';
import { getDb } from './client';

export const SCHEMA_VERSION = 1;

export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    email_verified_at TEXT,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','support_agent','moderator','admin','super_admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','deleted')),
    suspension_reason TEXT,
    age_verified_18_plus INTEGER NOT NULL DEFAULT 0 CHECK (age_verified_18_plus IN (0,1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deletion_requested_at TEXT,
    deleted_at TEXT
  );`,
  `CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);`,
  `CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT,
    location_city TEXT NOT NULL DEFAULT '',
    location_region TEXT NOT NULL DEFAULT '',
    location_country TEXT NOT NULL DEFAULT 'IN',
    interests_json TEXT NOT NULL DEFAULT '[]',
    skills_json TEXT NOT NULL DEFAULT '[]',
    profile_visibility TEXT NOT NULL DEFAULT 'public' CHECK (profile_visibility IN ('public','connections','private')),
    show_location INTEGER NOT NULL DEFAULT 1 CHECK (show_location IN (0,1)),
    allow_messages_from TEXT NOT NULL DEFAULT 'everyone' CHECK (allow_messages_from IN ('everyone','connections','task_participants')),
    dating_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (dating_opt_in IN (0,1)),
    avg_rating REAL NOT NULL DEFAULT 0,
    review_count INTEGER NOT NULL DEFAULT 0,
    completed_tasks_count INTEGER NOT NULL DEFAULT 0,
    reputation_score INTEGER NOT NULL DEFAULT 100,
    notification_prefs_json TEXT NOT NULL DEFAULT '{"email_applications":true,"email_messages":true,"email_payments":true,"email_connections":true,"email_security":true}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_profiles_city_country ON user_profiles(location_country, location_city);`,
  `CREATE INDEX IF NOT EXISTS idx_profiles_reputation ON user_profiles(reputation_score DESC);`,

  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    ip_address TEXT,
    user_agent TEXT,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);`,

  `CREATE TABLE IF NOT EXISTS auth_tokens (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('email_verify','password_reset')),
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_type ON auth_tokens(user_id, type);`,

  `CREATE TABLE IF NOT EXISTS oauth_accounts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider TEXT NOT NULL CHECK (provider IN ('google')),
    provider_account_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(provider, provider_account_id)
  );`,

  `CREATE TABLE IF NOT EXISTS task_categories (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT 'sparkles',
    color TEXT NOT NULL DEFAULT '#C8FF00',
    is_sensitive_opt_in INTEGER NOT NULL DEFAULT 0 CHECK (is_sensitive_opt_in IN (0,1)),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id TEXT NOT NULL REFERENCES task_categories(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    completion_requirements TEXT NOT NULL DEFAULT '',
    task_type TEXT NOT NULL CHECK (task_type IN ('paid','free')),
    reward_amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (reward_amount_minor >= 0),
    currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR','USD','EUR','GBP')),
    location_mode TEXT NOT NULL DEFAULT 'remote' CHECK (location_mode IN ('remote','in_person','hybrid')),
    city TEXT NOT NULL DEFAULT '',
    region TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT 'IN',
    visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','restricted')),
    consent_required INTEGER NOT NULL DEFAULT 0 CHECK (consent_required IN (0,1)),
    age_gate_18_plus INTEGER NOT NULL DEFAULT 1 CHECK (age_gate_18_plus IN (0,1)),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft','active','in_progress','completed','cancelled','expired','removed')),
    is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0,1)),
    is_demo_seed INTEGER NOT NULL DEFAULT 0 CHECK (is_demo_seed IN (0,1)),
    deadline_at TEXT,
    published_at TEXT,
    expires_at TEXT,
    completed_at TEXT,
    applications_count INTEGER NOT NULL DEFAULT 0,
    views_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_discovery ON tasks(status, visibility, expires_at DESC, published_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_category_status ON tasks(category_id, status, expires_at);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_type_reward ON tasks(task_type, status, reward_amount_minor DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_location ON tasks(status, country, city, location_mode);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_creator ON tasks(creator_id, status, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_expiry_sweep ON tasks(status, expires_at);`,
  `CREATE INDEX IF NOT EXISTS idx_tasks_featured ON tasks(is_featured, status, expires_at);`,

  `CREATE TABLE IF NOT EXISTS task_media (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    storage_key TEXT NOT NULL,
    public_url TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_task_media_task ON task_media(task_id, sort_order);`,

  `CREATE TABLE IF NOT EXISTS task_applications (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    applicant_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pitch TEXT NOT NULL,
    proposed_amount_minor INTEGER,
    consent_acknowledged INTEGER NOT NULL DEFAULT 0 CHECK (consent_acknowledged IN (0,1)),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn','expired')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(task_id, applicant_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_applications_task_status ON task_applications(task_id, status, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_applications_applicant ON task_applications(applicant_id, status, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS task_assignments (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL UNIQUE REFERENCES tasks(id) ON DELETE CASCADE,
    application_id TEXT NOT NULL UNIQUE REFERENCES task_applications(id),
    assignee_id TEXT NOT NULL REFERENCES users(id),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','submitted','completed','disputed','cancelled')),
    completion_note TEXT,
    completion_media_url TEXT,
    submitted_at TEXT,
    confirmed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_assignments_assignee ON task_assignments(assignee_id, status);`,

  `CREATE TABLE IF NOT EXISTS saved_tasks (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, task_id)
  );`,

  `CREATE TABLE IF NOT EXISTS surprise_history (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
    prompt_key TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_surprise_user ON surprise_history(user_id, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS connections (
    id TEXT PRIMARY KEY,
    requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (requester_id <> addressee_id),
    UNIQUE(requester_id, addressee_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_connections_addressee ON connections(addressee_id, status);`,

  `CREATE TABLE IF NOT EXISTS user_blocks (
    blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    CHECK (blocker_id <> blocked_id),
    PRIMARY KEY (blocker_id, blocked_id)
  );`,

  `CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
    type TEXT NOT NULL CHECK (type IN ('direct','task')),
    created_at TEXT NOT NULL,
    last_message_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_conversations_last_msg ON conversations(last_message_at DESC);`,

  `CREATE TABLE IF NOT EXISTS conversation_participants (
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_at TEXT,
    muted INTEGER NOT NULL DEFAULT 0 CHECK (muted IN (0,1)),
    PRIMARY KEY (conversation_id, user_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_conv_part_user ON conversation_participants(user_id);`,

  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    attachment_url TEXT,
    attachment_mime TEXT,
    is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0,1)),
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_messages_conv_created ON messages(conversation_id, created_at ASC);`,

  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id),
    assignment_id TEXT REFERENCES task_assignments(id),
    payer_id TEXT NOT NULL REFERENCES users(id),
    payee_id TEXT NOT NULL REFERENCES users(id),
    provider TEXT NOT NULL CHECK (provider IN ('mock','razorpay','stripe')),
    provider_order_id TEXT UNIQUE,
    provider_payment_id TEXT,
    gross_amount_minor INTEGER NOT NULL CHECK (gross_amount_minor > 0),
    commission_rate_bps INTEGER NOT NULL CHECK (commission_rate_bps >= 0 AND commission_rate_bps <= 5000),
    commission_amount_minor INTEGER NOT NULL CHECK (commission_amount_minor >= 0),
    net_amount_minor INTEGER NOT NULL CHECK (net_amount_minor >= 0),
    currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR','USD','EUR','GBP')),
    status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created','pending_payment','authorized','paid','completion_pending','settled','refund_requested','refunded','partially_refunded','cancelled','failed','disputed')),
    cancellation_reason TEXT,
    idempotency_key TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    paid_at TEXT,
    settled_at TEXT,
    refunded_at TEXT
  );`,
  `CREATE INDEX IF NOT EXISTS idx_tx_payer ON transactions(payer_id, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_tx_payee ON transactions(payee_id, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_tx_task ON transactions(task_id);`,
  `CREATE INDEX IF NOT EXISTS idx_tx_status ON transactions(status, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS payment_events (
    id TEXT PRIMARY KEY,
    transaction_id TEXT REFERENCES transactions(id),
    provider TEXT NOT NULL,
    provider_event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    signature_verified INTEGER NOT NULL CHECK (signature_verified IN (0,1)),
    payload_json TEXT NOT NULL,
    processed_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_pay_events_tx ON payment_events(transaction_id);`,

  `CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id),
    transaction_id TEXT REFERENCES transactions(id),
    reviewer_id TEXT NOT NULL REFERENCES users(id),
    reviewee_id TEXT NOT NULL REFERENCES users(id),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    CHECK (reviewer_id <> reviewee_id),
    UNIQUE(task_id, reviewer_id, reviewee_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews(reviewee_id, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link_url TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0,1)),
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS email_outbox (
    id TEXT PRIMARY KEY,
    to_email TEXT NOT NULL,
    subject TEXT NOT NULL,
    html_body TEXT NOT NULL,
    text_body TEXT NOT NULL,
    provider TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('queued','sent','failed','dev_logged')),
    provider_message_id TEXT,
    error_message TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_email_outbox_to ON email_outbox(to_email, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    reporter_id TEXT NOT NULL REFERENCES users(id),
    target_type TEXT NOT NULL CHECK (target_type IN ('task','user','message','review')),
    target_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','resolved','dismissed')),
    assigned_to TEXT REFERENCES users(id),
    resolution_note TEXT,
    created_at TEXT NOT NULL,
    resolved_at TEXT
  );`,
  `CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS moderation_actions (
    id TEXT PRIMARY KEY,
    actor_id TEXT NOT NULL REFERENCES users(id),
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    action TEXT NOT NULL,
    reason TEXT NOT NULL,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_mod_actions_created ON moderation_actions(created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_role TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    ip_address TEXT,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS platform_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS dive_questions (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    author_handle TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Community',
    question TEXT NOT NULL,
    hint TEXT NOT NULL DEFAULT 'Type the rarest real answer you can think of!',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','removed')),
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_dive_questions_active ON dive_questions(status, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS dive_submissions (
    id TEXT PRIMARY KEY,
    day_key TEXT NOT NULL,
    prompt_id TEXT NOT NULL,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    guest_key TEXT,
    raw_answer TEXT NOT NULL,
    normalized_answer TEXT NOT NULL,
    depth_meters INTEGER NOT NULL DEFAULT 0,
    rarity_tier TEXT NOT NULL DEFAULT 'surface',
    pack_id TEXT NOT NULL DEFAULT 'daily',
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_dive_day_prompt ON dive_submissions(day_key, prompt_id, normalized_answer);`,
  `CREATE INDEX IF NOT EXISTS idx_dive_user ON dive_submissions(user_id, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS dive_profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    current_streak INTEGER NOT NULL DEFAULT 0,
    best_streak INTEGER NOT NULL DEFAULT 0,
    total_depth_meters INTEGER NOT NULL DEFAULT 0,
    games_played INTEGER NOT NULL DEFAULT 0,
    last_played_day TEXT,
    streak_freezes INTEGER NOT NULL DEFAULT 0,
    unlocked_buddies_json TEXT NOT NULL DEFAULT '["baby_chai"]',
    equipped_buddy TEXT NOT NULL DEFAULT 'baby_chai',
    updated_at TEXT NOT NULL
  );`,

  `CREATE TABLE IF NOT EXISTS store_purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    guest_key TEXT,
    sku TEXT NOT NULL,
    target_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    provider TEXT NOT NULL DEFAULT 'mock',
    status TEXT NOT NULL DEFAULT 'paid' CHECK (status IN ('pending','paid','refunded','cancelled')),
    metadata_json TEXT NOT NULL DEFAULT '{}',
    expires_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_store_user_sku ON store_purchases(user_id, sku, status);`,

  `CREATE TABLE IF NOT EXISTS wall_thoughts (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    author_handle TEXT NOT NULL,
    body TEXT NOT NULL,
    mood_tag TEXT NOT NULL DEFAULT 'Shower Thought',
    color TEXT NOT NULL DEFAULT '#C8FF00',
    is_golden_vip INTEGER NOT NULL DEFAULT 0 CHECK (is_golden_vip IN (0,1)),
    reactions_fire INTEGER NOT NULL DEFAULT 0,
    reactions_skull INTEGER NOT NULL DEFAULT 0,
    reactions_squid INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_wall_thoughts_created ON wall_thoughts(is_golden_vip DESC, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS billboard_shoutouts (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    handle TEXT NOT NULL,
    message TEXT NOT NULL,
    link_url TEXT,
    amount_minor INTEGER NOT NULL DEFAULT 4900,
    currency TEXT NOT NULL DEFAULT 'INR',
    provider TEXT NOT NULL DEFAULT 'mock',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending','active','expired','removed')),
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_billboard_active ON billboard_shoutouts(status, expires_at DESC, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS task_proofs (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    post_url TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    tagged_brand INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    stars_awarded INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    UNIQUE(task_id, user_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_task_proofs_task ON task_proofs(task_id, status, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS memes (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    author_handle TEXT NOT NULL,
    template_id TEXT NOT NULL DEFAULT 'delulu',
    top_text TEXT NOT NULL,
    bottom_text TEXT NOT NULL DEFAULT '',
    bg_color TEXT NOT NULL DEFAULT '#C8FF00',
    is_crowned INTEGER NOT NULL DEFAULT 0 CHECK (is_crowned IN (0,1)),
    votes_fire INTEGER NOT NULL DEFAULT 0,
    votes_skull INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_memes_feed ON memes(is_crowned DESC, votes_fire DESC, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS social_posts (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    author_handle TEXT NOT NULL,
    is_anonymous INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0,1)),
    anon_alias TEXT,
    post_type TEXT NOT NULL DEFAULT 'thought' CHECK (post_type IN ('thought','confession','poll','ask_answer')),
    body TEXT NOT NULL,
    poll_options_json TEXT,
    mood_tag TEXT NOT NULL DEFAULT 'Unfiltered',
    bg_color TEXT NOT NULL DEFAULT '#fffdf7',
    is_golden_vip INTEGER NOT NULL DEFAULT 0 CHECK (is_golden_vip IN (0,1)),
    likes_count INTEGER NOT NULL DEFAULT 0,
    replies_count INTEGER NOT NULL DEFAULT 0,
    reposts_count INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_social_posts_feed ON social_posts(is_golden_vip DESC, created_at DESC);`,
  `CREATE INDEX IF NOT EXISTS idx_social_posts_user ON social_posts(user_id, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS social_replies (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    author_handle TEXT NOT NULL,
    is_anonymous INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0,1)),
    anon_alias TEXT,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_social_replies_post ON social_replies(post_id, created_at ASC);`,

  `CREATE TABLE IF NOT EXISTS social_poll_votes (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
    voter_key TEXT NOT NULL,
    option_index INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(post_id, voter_key)
  );`,

  `CREATE TABLE IF NOT EXISTS user_follows (
    follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (follower_id, following_id)
  );`,
  `CREATE INDEX IF NOT EXISTS idx_follows_following ON user_follows(following_id, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS anon_asks (
    id TEXT PRIMARY KEY,
    recipient_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_username TEXT NOT NULL,
    prompt_text TEXT NOT NULL,
    sender_hint TEXT NOT NULL DEFAULT 'Anonymous Ghost',
    answer_text TEXT,
    answered_post_id TEXT REFERENCES social_posts(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','answered','dismissed')),
    created_at TEXT NOT NULL,
    answered_at TEXT
  );`,
  `CREATE INDEX IF NOT EXISTS idx_anon_asks_recipient ON anon_asks(recipient_user_id, status, created_at DESC);`,

  `CREATE TABLE IF NOT EXISTS thrift_products (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    brand_name TEXT NOT NULL,
    brand_handle TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_label TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Streetwear',
    image_url TEXT,
    buy_url TEXT NOT NULL,
    is_featured INTEGER NOT NULL DEFAULT 0 CHECK (is_featured IN (0,1)),
    clicks_count INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','removed')),
    expires_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE INDEX IF NOT EXISTS idx_thrift_active ON thrift_products(status, is_featured DESC, created_at DESC);`,
];

export const DEFAULT_CATEGORIES = [
  { id: 'cat-weird-random', slug: 'weird-and-random', name: 'Weird and Random', description: 'Unpredictable side quests, bizarre dares, and internet energy.', icon: 'sparkles', color: '#C8FF00', isSensitiveOptIn: 0, sortOrder: 1 },
  { id: 'cat-entertainment', slug: 'entertainment', name: 'Entertainment', description: 'Movies, concerts, watch parties, and chaotic fun.', icon: 'clapperboard', color: '#FF2E93', isSensitiveOptIn: 0, sortOrder: 2 },
  { id: 'cat-social', slug: 'social-experiences', name: 'Social Experiences', description: 'Café hops, board games, book swaps, and meeting cool humans.', icon: 'users', color: '#8B5CF6', isSensitiveOptIn: 0, sortOrder: 3 },
  { id: 'cat-dating', slug: 'dating-and-meetups', name: 'Dating and Meetups', description: 'Opt-in, consent-first 18+ meetups and coffee dates.', icon: 'heart', color: '#FF4D6D', isSensitiveOptIn: 1, sortOrder: 4 },
  { id: 'cat-creative', slug: 'creative-challenges', name: 'Creative Challenges', description: '5-minute doodles, zines, reels, music drops, and remix battles.', icon: 'palette', color: '#FFB800', isSensitiveOptIn: 0, sortOrder: 5 },
  { id: 'cat-photo', slug: 'photography', name: 'Photography', description: 'Golden-hour walks, film rolls, candid portraits, and edits.', icon: 'camera', color: '#00D4FF', isSensitiveOptIn: 0, sortOrder: 6 },
  { id: 'cat-tech', slug: 'technology', name: 'Technology', description: 'Quick bug squashes, website roasts, automation hacks, and builds.', icon: 'cpu', color: '#22C55E', isSensitiveOptIn: 0, sortOrder: 7 },
  { id: 'cat-education', slug: 'education', name: 'Education', description: 'Study buddies, mock interviews, tutoring, and skill swaps.', icon: 'graduation-cap', color: '#38BDF8', isSensitiveOptIn: 0, sortOrder: 8 },
  { id: 'cat-local', slug: 'local-assistance', name: 'Local Assistance', description: 'Errands, queue holding, thrift scouts, and neighborhood favors.', icon: 'map-pin', color: '#FF4D1F', isSensitiveOptIn: 0, sortOrder: 9 },
  { id: 'cat-pro', slug: 'professional-services', name: 'Professional Services', description: 'Design critiques, pitch decks, copywriting, and quick consulting.', icon: 'briefcase', color: '#A78BFA', isSensitiveOptIn: 0, sortOrder: 10 },
  { id: 'cat-lifestyle', slug: 'lifestyle', name: 'Lifestyle', description: 'Wardrobe overhauls, running clubs, habits, and reset challenges.', icon: 'sun', color: '#FACC15', isSensitiveOptIn: 0, sortOrder: 11 },
  { id: 'cat-food-travel', slug: 'food-and-travel', name: 'Food and Travel', description: 'Street food crawls, hidden cafés, weekend itineraries, and recs.', icon: 'utensils', color: '#FB923C', isSensitiveOptIn: 0, sortOrder: 12 },
  { id: 'cat-gaming', slug: 'gaming', name: 'Gaming', description: 'Co-op squads, tournament brackets, retro speedruns, and chill lobbies.', icon: 'gamepad-2', color: '#34D399', isSensitiveOptIn: 0, sortOrder: 13 },
  { id: 'cat-other', slug: 'other', name: 'Other', description: 'Anything reasonable that refuses to fit in a neat box.', icon: 'shapes', color: '#E2E8F0', isSensitiveOptIn: 0, sortOrder: 14 },
];

export const DEFAULT_SETTINGS: Array<{ key: string; value: unknown }> = [
  { key: 'commission_rate_bps', value: Number(process.env.DEFAULT_COMMISSION_RATE_BPS || 1500) },
  { key: 'default_currency', value: process.env.DEFAULT_CURRENCY || 'INR' },
  {
    key: 'homepage_announcement',
    value: {
      enabled: true,
      text: 'EVERY TASK DROPS FOR 7 DAYS. NO GHOST TOWN. NO BORING FEEDS.',
      ctaLabel: 'Drop a task',
      ctaHref: '/tasks/new',
    },
  },
  {
    key: 'feature_flags',
    value: {
      surprise_me: true,
      dating_category: true,
      google_oauth: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      ai_recommendations: false,
      community_leaderboards: false,
      task_collections: false,
      group_tasks: false,
      verified_creators: false,
      memberships: false,
      referrals: false,
      sponsored_tasks: false,
    },
  },
];

let migrationPromise: Promise<void> | null = null;

export async function migrateDatabase(client: Client = getDb()): Promise<void> {
  await client.execute('PRAGMA foreign_keys = ON;');
  for (const sql of SCHEMA_STATEMENTS) {
    await client.execute(sql);
  }

  // Idempotent column upgrades for Priority Drops, Brand Gift Giveaways, and Ajeeb Stars
  const alterStatements = [
    `ALTER TABLE tasks ADD COLUMN priority_tier INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE tasks ADD COLUMN gift_title TEXT`,
    `ALTER TABLE tasks ADD COLUMN giveaway_winner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL`,
    `ALTER TABLE tasks ADD COLUMN giveaway_drawn_at TEXT`,
    `ALTER TABLE tasks ADD COLUMN stars_reward INTEGER NOT NULL DEFAULT 25`,
    `ALTER TABLE user_profiles ADD COLUMN stars_balance INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE billboard_shoutouts ADD COLUMN media_url TEXT`,
    `ALTER TABLE billboard_shoutouts ADD COLUMN media_type TEXT NOT NULL DEFAULT 'none'`,
  ];
  for (const alterSql of alterStatements) {
    try {
      await client.execute(alterSql);
    } catch {
      // Column already exists
    }
  }

  const now = new Date().toISOString();

  await client.execute({
    sql: `INSERT OR IGNORE INTO schema_migrations (version, applied_at) VALUES (?, ?)`,
    args: [SCHEMA_VERSION, now],
  });

  for (const cat of DEFAULT_CATEGORIES) {
    await client.execute({
      sql: `INSERT OR IGNORE INTO task_categories
        (id, slug, name, description, icon, color, is_sensitive_opt_in, is_active, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      args: [cat.id, cat.slug, cat.name, cat.description, cat.icon, cat.color, cat.isSensitiveOptIn, cat.sortOrder, now],
    });
  }

  for (const setting of DEFAULT_SETTINGS) {
    await client.execute({
      sql: `INSERT OR IGNORE INTO platform_settings (key, value_json, updated_by, updated_at) VALUES (?, ?, NULL, ?)`,
      args: [setting.key, JSON.stringify(setting.value), now],
    });
  }
}

export async function ensureMigrated(): Promise<void> {
  if (!migrationPromise) {
    migrationPromise = migrateDatabase().catch((err) => {
      migrationPromise = null;
      throw err;
    });
  }
  await migrationPromise;
}

export function resetMigrationStateForTests(): void {
  migrationPromise = null;
}
