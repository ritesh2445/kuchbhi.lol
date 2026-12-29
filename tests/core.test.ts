import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, verifyPassword, generatePkcePair, sha256Hex } from '@/lib/crypto';
import { computePublicExpiresAt, canTransitionTaskStatus, isTaskExpired, PUBLIC_LIFECYCLE_DAYS } from '@/lib/lifecycle';
import { screenContentForSafety } from '@/lib/safety';
import { verifyCsrfOrigin } from '@/lib/http';
import { checkRateLimit, clearRateLimitsForTests } from '@/lib/rate-limit';
import { hasMinRole } from '@/lib/auth';
import { sniffImageMime, signLocalUpload, verifyLocalUploadSignature, createSignedUpload } from '@/lib/storage';
import {
  calculateCommission,
  createOrderForTask,
  issueProviderRefund,
  processVerifiedPaymentWebhook,
  signWebhookPayload,
  verifyWebhookSignature,
} from '@/lib/payments';
import { getDb, resetDbClientForTests } from '@/db/client';
import { migrateDatabase, resetMigrationStateForTests } from '@/db/schema';
import { runExpiryCleanup } from '@/lib/expiry';
import { DIVE_PROMPT_BANK, getPromptsForPack, scoreDiveAnswer } from '@/lib/dive';
import { getStoreProduct, STORE_PRODUCTS } from '@/lib/store';
import { CHAOS_EFFECTS, getChaosEffect, TOTAL_CHAOS_EFFECTS } from '@/lib/chaos-effects';

const TEST_DB_PATH = path.resolve(process.cwd(), 'data', 'vitest-ajeeb.db');

beforeAll(async () => {
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
  process.env.TURSO_DATABASE_URL = `file:${TEST_DB_PATH}`;
  process.env.PAYMENT_PROVIDER = 'mock';
  process.env.PAYMENT_WEBHOOK_SECRET = 'test-webhook-secret-123456';
  resetDbClientForTests();
  resetMigrationStateForTests();
  await migrateDatabase(getDb());
});

afterAll(() => {
  resetDbClientForTests();
  if (fs.existsSync(TEST_DB_PATH)) fs.unlinkSync(TEST_DB_PATH);
});

describe('Security & Crypto Primitives', () => {
  it('hashes and verifies passwords safely with per-user salts', () => {
    const h1 = hashPassword('SuperSecret99');
    const h2 = hashPassword('SuperSecret99');
    expect(h1).not.toEqual(h2);
    expect(verifyPassword('SuperSecret99', h1)).toBe(true);
    expect(verifyPassword('WrongPass99', h1)).toBe(false);
    expect(verifyPassword('anything', null)).toBe(false);
  });

  it('generates valid PKCE pairs and SHA-256 hashes', () => {
    const { verifier, challenge } = generatePkcePair();
    expect(verifier.length).toBeGreaterThan(20);
    expect(challenge.length).toBeGreaterThan(20);
    expect(sha256Hex('abc')).toHaveLength(64);
  });

  it('enforces RBAC hierarchy correctly', () => {
    expect(hasMinRole('user', 'moderator')).toBe(false);
    expect(hasMinRole('support_agent', 'support_agent')).toBe(true);
    expect(hasMinRole('support_agent', 'moderator')).toBe(false);
    expect(hasMinRole('moderator', 'support_agent')).toBe(true);
    expect(hasMinRole('admin', 'moderator')).toBe(true);
    expect(hasMinRole('super_admin', 'admin')).toBe(true);
  });

  it('verifies CSRF origin headers on mutations', () => {
    const goodReq = new Request('https://ajeeb.lol/api/tasks', {
      method: 'POST',
      headers: { host: 'ajeeb.lol', origin: 'https://ajeeb.lol' },
    });
    const badReq = new Request('https://ajeeb.lol/api/tasks', {
      method: 'POST',
      headers: { host: 'ajeeb.lol', origin: 'https://evil.example' },
    });
    expect(verifyCsrfOrigin(goodReq)).toBe(true);
    expect(verifyCsrfOrigin(badReq)).toBe(false);
  });

  it('enforces rate limits per bucket', () => {
    clearRateLimitsForTests();
    expect(checkRateLimit('u1', { windowMs: 60_000, maxRequests: 2 }).allowed).toBe(true);
    expect(checkRateLimit('u1', { windowMs: 60_000, maxRequests: 2 }).allowed).toBe(true);
    expect(checkRateLimit('u1', { windowMs: 60_000, maxRequests: 2 }).allowed).toBe(false);
  });
});

describe('Safety & Upload Validation', () => {
  it('blocks illegal, violent, and non-consensual task descriptions', () => {
    expect(screenContentForSafety('Help me roast my portfolio website').allowed).toBe(true);
    expect(screenContentForSafety('Want someone to secretly film my neighbor').allowed).toBe(false);
    expect(screenContentForSafety('Looking to buy drugs tonight').allowed).toBe(false);
  });

  it('validates image magic bytes and signed local upload URLs', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(sniffImageMime(pngHeader)).toBe('image/png');
    expect(sniffImageMime(Buffer.from('<html>not an image</html>'))).toBeNull();

    const exp = Math.floor(Date.now() / 1000) + 60;
    const sig = signLocalUpload('tasks/2026/a.png', 'image/png', 1024, exp);
    expect(verifyLocalUploadSignature('tasks/2026/a.png', 'image/png', 1024, exp, sig)).toBe(true);
    expect(verifyLocalUploadSignature('tasks/../etc/passwd', 'image/png', 1024, exp, sig)).toBe(false);
    expect(verifyLocalUploadSignature('tasks/2026/a.png', 'image/png', 1024, exp - 120, sig)).toBe(false);
  });

  it('generates HMAC-SHA1 signed ImageKit direct upload params when configured', async () => {
    const prevPub = process.env.IMAGEKIT_PUBLIC_KEY;
    const prevPriv = process.env.IMAGEKIT_PRIVATE_KEY;
    const prevUrl = process.env.IMAGEKIT_URL_ENDPOINT;
    try {
      process.env.IMAGEKIT_PUBLIC_KEY = 'public_test_key';
      process.env.IMAGEKIT_PRIVATE_KEY = 'private_test_key';
      process.env.IMAGEKIT_URL_ENDPOINT = 'https://ik.imagekit.io/ajeebtest/';
      const signed = await createSignedUpload({
        scope: 'tasks',
        mimeType: 'image/webp',
        sizeBytes: 90_000,
      });
      expect(signed.provider).toBe('imagekit');
      expect(signed.method).toBe('POST');
      expect(signed.uploadUrl).toBe('https://upload.imagekit.io/api/v1/files/upload');
      expect(signed.publicUrl.startsWith('https://ik.imagekit.io/ajeebtest/ajeeb/tasks/')).toBe(true);
      expect(signed.formFields?.publicKey).toBe('public_test_key');
      expect(signed.formFields?.signature).toHaveLength(40);
      expect(signed.formFields?.token).toBeTruthy();
      expect(signed.formFields?.expire).toBeTruthy();
    } finally {
      if (prevPub === undefined) delete process.env.IMAGEKIT_PUBLIC_KEY;
      else process.env.IMAGEKIT_PUBLIC_KEY = prevPub;
      if (prevPriv === undefined) delete process.env.IMAGEKIT_PRIVATE_KEY;
      else process.env.IMAGEKIT_PRIVATE_KEY = prevPriv;
      if (prevUrl === undefined) delete process.env.IMAGEKIT_URL_ENDPOINT;
      else process.env.IMAGEKIT_URL_ENDPOINT = prevUrl;
    }
  });
});

describe('7-Day Content Lifecycle & Expiry Automation', () => {
  it('caps public discoverability strictly at 7 days', () => {
    const now = new Date('2026-12-01T00:00:00.000Z');
    const farFuture = '2027-03-01T00:00:00.000Z';
    const capped = computePublicExpiresAt(now, farFuture);
    const diffDays = (new Date(capped).getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    expect(diffDays).toBe(PUBLIC_LIFECYCLE_DAYS);

    const sooner = '2026-12-03T00:00:00.000Z';
    expect(computePublicExpiresAt(now, sooner)).toBe(sooner);
    expect(canTransitionTaskStatus('active', 'expired')).toBe(true);
    expect(canTransitionTaskStatus('expired', 'active')).toBe(false);
    expect(isTaskExpired('active', '2020-01-01T00:00:00.000Z')).toBe(true);
  });

  it('expires overdue tasks & pending apps while preserving financial and user records', async () => {
    const db = getDb();
    const past = '2020-01-01T00:00:00.000Z';
    const future = '2099-01-01T00:00:00.000Z';
    const nowIso = new Date().toISOString();

    await db.execute({
      sql: `INSERT INTO users (id, email, role, status, age_verified_18_plus, created_at, updated_at)
            VALUES ('u_creator', 'c@test.local', 'user', 'active', 1, ?, ?),
                   ('u_worker', 'w@test.local', 'user', 'active', 1, ?, ?)`,
      args: [nowIso, nowIso, nowIso, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO user_profiles (user_id, username, display_name, created_at, updated_at)
            VALUES ('u_creator', 'creator1', 'Creator', ?, ?),
                   ('u_worker', 'worker1', 'Worker', ?, ?)`,
      args: [nowIso, nowIso, nowIso, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO tasks (id, creator_id, category_id, title, description, task_type, reward_amount_minor, currency, location_mode, status, published_at, expires_at, created_at, updated_at)
            VALUES ('t_old', 'u_creator', 'cat-tech', 'Old task drop', 'Long enough description for old task.', 'paid', 100000, 'INR', 'remote', 'active', ?, ?, ?, ?),
                   ('t_fresh', 'u_creator', 'cat-tech', 'Fresh task drop', 'Long enough description for fresh task.', 'free', 0, 'INR', 'remote', 'active', ?, ?, ?, ?)`,
      args: [past, past, past, past, nowIso, future, nowIso, nowIso],
    });
    await db.execute({
      sql: `INSERT INTO task_applications (id, task_id, applicant_id, pitch, status, created_at, updated_at)
            VALUES ('a_old', 't_old', 'u_worker', 'Count me in please!', 'pending', ?, ?)`,
      args: [past, past],
    });

    // Create a payment order on t_old to confirm financial records survive expiry cleanup
    const order = await createOrderForTask({
      taskId: 't_old',
      assignmentId: null,
      payerId: 'u_creator',
      payeeId: 'u_worker',
      grossAmountMinor: 100000,
      currency: 'INR',
      idempotencyKey: 'idem_expiry_preserve',
    });

    const res = await runExpiryCleanup({ role: 'vitest' });
    expect(res.expiredTasks).toBe(1);
    expect(res.expiredApplications).toBe(1);

    const tOld = await db.execute(`SELECT status FROM tasks WHERE id = 't_old'`);
    const tFresh = await db.execute(`SELECT status FROM tasks WHERE id = 't_fresh'`);
    const aOld = await db.execute(`SELECT status FROM task_applications WHERE id = 'a_old'`);
    const txCheck = await db.execute({ sql: `SELECT id FROM transactions WHERE id = ?`, args: [order.transactionId] });

    expect(tOld.rows[0]?.status).toBe('expired');
    expect(tFresh.rows[0]?.status).toBe('active');
    expect(aOld.rows[0]?.status).toBe('expired');
    expect(txCheck.rows.length).toBe(1);
  });
});

describe('Payments, Commission & Webhook Verification', () => {
  it('calculates platform commission and net payout accurately', () => {
    const calc = calculateCommission(120000, 1000); // ₹1,200 at 10%
    expect(calc.commissionAmountMinor).toBe(12000);
    expect(calc.netAmountMinor).toBe(108000);
  });

  it('enforces idempotency, HMAC signature verification, and replay protection', async () => {
    const o1 = await createOrderForTask({
      taskId: 't_old',
      assignmentId: null,
      payerId: 'u_creator',
      payeeId: 'u_worker',
      grossAmountMinor: 50000,
      currency: 'INR',
      idempotencyKey: 'idem_unique_order_1',
    });
    const o2 = await createOrderForTask({
      taskId: 't_old',
      assignmentId: null,
      payerId: 'u_creator',
      payeeId: 'u_worker',
      grossAmountMinor: 50000,
      currency: 'INR',
      idempotencyKey: 'idem_unique_order_1',
    });
    expect(o1.transactionId).toBe(o2.transactionId);

    const payload = JSON.stringify({ id: 'evt_1', type: 'payment.captured', orderId: o1.providerOrderId });
    const sig = signWebhookPayload('mock', payload);
    expect(verifyWebhookSignature('mock', payload, sig)).toBe(true);
    expect(verifyWebhookSignature('mock', payload, 'deadbeef')).toBe(false);

    const first = await processVerifiedPaymentWebhook({
      provider: 'mock',
      providerEventId: 'evt_1',
      eventType: 'payment.captured',
      providerOrderId: o1.providerOrderId,
      providerPaymentId: 'pay_1',
      signatureVerified: true,
      rawPayload: payload,
    });
    expect(first.processed).toBe(true);
    expect(first.newStatus).toBe('paid');

    // Replay same event ID -> ignored as duplicate
    const replay = await processVerifiedPaymentWebhook({
      provider: 'mock',
      providerEventId: 'evt_1',
      eventType: 'payment.captured',
      providerOrderId: o1.providerOrderId,
      providerPaymentId: 'pay_1',
      signatureVerified: true,
      rawPayload: payload,
    });
    expect(replay.processed).toBe(false);
    expect(replay.duplicate).toBe(true);

    // Expiring an unfulfilled paid task auto-flags the transaction for refund, and admin refund settles it
    const cleanup = await runExpiryCleanup({ id: null, role: 'system_cron' });
    expect(cleanup.flaggedRefunds).toBeGreaterThanOrEqual(1);

    const flaggedTx = await getDb().execute({
      sql: `SELECT status FROM transactions WHERE id = ?`,
      args: [o1.transactionId],
    });
    expect(flaggedTx.rows[0]?.status).toBe('refund_requested');

    const refunded = await issueProviderRefund({
      transactionId: o1.transactionId,
      reason: 'Task expired without completion',
      actorId: null,
      actorRole: 'admin',
    });
    expect(refunded.status).toBe('refunded');
    expect(refunded.providerRefundId).toBeTruthy();
  });
});

describe('Ajeeb Dive Rarity Engine & Monetization Store', () => {
  it('scores rare answers dramatically deeper than normie surface answers', () => {
    const prompt = DIVE_PROMPT_BANK.find((p) => p.id === 'p_midnight_snack')!;
    const common = scoreDiveAnswer(prompt, 'Maggi');
    const rare = scoreDiveAnswer(prompt, 'bun maska');
    expect(common.depthMeters).toBeLessThan(1000);
    expect(rare.depthMeters).toBeGreaterThan(4000);
    expect(getPromptsForPack('daily', '2026-12-26')).toHaveLength(5);
  });

  it('enforces >= $2.00 USD global ARPU floor (>= $200 per 100 global buyers) across all store SKUs', () => {
    expect(STORE_PRODUCTS.length).toBeGreaterThanOrEqual(10);
    for (const p of STORE_PRODUCTS) {
      expect(p.prices.USD).toBeGreaterThanOrEqual(200); // >= $2.00 USD -> 100 global buyers >= $200+
      expect(p.prices.INR).toBeGreaterThanOrEqual(4900); // >= ₹49 INR accessible India tier
      expect(p.prices.EUR).toBeGreaterThanOrEqual(200);
      expect(p.prices.GBP).toBeGreaterThanOrEqual(199);
    }
    expect(getStoreProduct('founder_lifetime_pass')?.prices.USD).toBe(1499);
    expect(getStoreProduct('meme_crown_24h')?.prices.USD).toBe(299);
    expect(getStoreProduct('priority_drop_1')?.prices.INR).toBe(4900);
  });

  it('provides 4 curated chaos effects (Earthquake, Disco Rave, Gravity Flip, Emoji Storm)', () => {
    expect(TOTAL_CHAOS_EFFECTS).toBe(4);
    const uniqueTitles = new Set(CHAOS_EFFECTS.map((e) => e.title));
    expect(uniqueTitles.size).toBe(4);
    expect(getChaosEffect(1).visual).toBe('quake');
    expect(getChaosEffect(5).visual).toBe('quake');
  });
});
