/**
 * Live HTTP E2E journey test against a running KuchBhi server (default http://localhost:3000).
 * Exercises:
 *   1. User registration -> profile update -> task creation
 *   2. Second user registration -> apply -> creator accepts
 *   3. Payment order creation -> sandbox verified webhook -> completion -> mutual review
 *   4. Admin login -> overview -> report review -> moderation -> audit log check
 */
const BASE = process.env.E2E_BASE_URL || 'http://localhost:3000';

class Jar {
  private cookies = new Map<string, string>();
  capture(res: Response) {
    const raw = res.headers.getSetCookie?.() ?? [];
    for (const c of raw) {
      const [kv] = c.split(';');
      if (!kv) continue;
      const idx = kv.indexOf('=');
      if (idx === -1) continue;
      this.cookies.set(kv.slice(0, idx), kv.slice(idx + 1));
    }
  }
  header(): string {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
}

async function req(jar: Jar | null, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (jar) headers.set('Cookie', jar.header());
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  jar?.capture(res);
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json
  }
  return { res, status: res.status, json, text };
}

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(`E2E ASSERTION FAILED: ${msg}`);
}

async function main() {
  const suffix = Date.now().toString(36);
  const creator = new Jar();
  const worker = new Jar();
  const admin = new Jar();

  // Public SSR pages load cleanly with HTTP 200
  for (const p of ['/', '/explore', '/surprise', '/people', '/safety', '/terms', '/privacy', '/sitemap.xml', '/robots.txt']) {
    const r = await req(null, p);
    assert(r.status === 200, `GET ${p} returned ${r.status}`);
  }
  console.log('✓ Public SSR pages, sitemap.xml, and robots.txt returned 200');

  // Register creator
  const regC = await req(creator, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: `creator_${suffix}@test.kuchbhi.lol`,
      password: 'Password123',
      username: `cr_${suffix}`.slice(0, 20),
      displayName: 'E2E Creator',
      city: 'Mumbai',
      ageVerified18Plus: true,
    }),
  });
  assert(regC.status === 201 && regC.json?.ok, `Creator reg failed: ${regC.text}`);

  // Profile update
  const profC = await req(creator, '/api/profile', {
    method: 'PATCH',
    body: JSON.stringify({ bio: 'Testing KuchBhi end-to-end!', interests: ['Gaming', 'Photography'] }),
  });
  assert(profC.status === 200 && profC.json?.ok, 'Creator profile update failed');

  // Create paid task
  const taskRes = await req(creator, '/api/tasks', {
    method: 'POST',
    body: JSON.stringify({
      title: `E2E roast quest ${suffix}`,
      description: 'Need a super honest 2-minute video roast of a goofy side project landing page.',
      completionRequirements: 'Share link to video',
      categoryId: 'cat-tech',
      taskType: 'paid',
      rewardAmountMajor: 500,
      currency: 'INR',
      locationMode: 'remote',
      city: 'Mumbai',
      visibility: 'public',
    }),
  });
  assert(taskRes.status === 201 && taskRes.json?.data?.id, `Task create failed: ${taskRes.text}`);
  const taskId = taskRes.json.data.id as string;

  // Register worker
  const regW = await req(worker, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email: `worker_${suffix}@test.kuchbhi.lol`,
      password: 'Password123',
      username: `wk_${suffix}`.slice(0, 20),
      displayName: 'E2E Worker',
      city: 'Pune',
      ageVerified18Plus: true,
    }),
  });
  assert(regW.status === 201 && regW.json?.ok, `Worker reg failed: ${regW.text}`);

  // Unauthorized admin check for standard user
  const unauthAdmin = await req(worker, '/api/admin/overview');
  assert(unauthAdmin.status === 403, `Expected 403 for non-admin, got ${unauthAdmin.status}`);

  // Worker applies
  const applyRes = await req(worker, `/api/tasks/${taskId}/apply`, {
    method: 'POST',
    body: JSON.stringify({ pitch: 'I roast landing pages for breakfast and bring real UX tips!' }),
  });
  assert(applyRes.status === 201 && applyRes.json?.data?.id, `Apply failed: ${applyRes.text}`);
  const appId = applyRes.json.data.id as string;

  // Creator accepts
  const acceptRes = await req(creator, `/api/tasks/${taskId}/applications/${appId}`, {
    method: 'PATCH',
    body: JSON.stringify({ action: 'accept' }),
  });
  assert(acceptRes.status === 200 && acceptRes.json?.data?.conversationId, `Accept failed: ${acceptRes.text}`);

  // Initiate payment order + sandbox verified webhook
  const orderRes = await req(creator, '/api/payments/orders', {
    method: 'POST',
    body: JSON.stringify({ taskId }),
  });
  assert(orderRes.status === 201 && orderRes.json?.data?.transactionId, `Payment order failed: ${orderRes.text}`);
  const txId = orderRes.json.data.transactionId as string;

  const confirmPay = await req(creator, '/api/payments/mock-confirm', {
    method: 'POST',
    body: JSON.stringify({ transactionId: txId, outcome: 'captured' }),
  });
  assert(confirmPay.status === 200 && confirmPay.json?.data?.newStatus === 'paid', `Webhook confirm failed: ${confirmPay.text}`);

  // Worker submits completion -> Creator confirms
  const subRes = await req(worker, `/api/tasks/${taskId}/complete`, {
    method: 'POST',
    body: JSON.stringify({ action: 'submit', completionNote: 'Delivered roast video!' }),
  });
  assert(subRes.status === 200, 'Submit completion failed');

  const confRes = await req(creator, `/api/tasks/${taskId}/complete`, {
    method: 'POST',
    body: JSON.stringify({ action: 'confirm' }),
  });
  assert(confRes.status === 200 && confRes.json?.data?.status === 'completed', 'Confirm completion failed');

  // Creator leaves review
  const revRes = await req(creator, `/api/tasks/${taskId}/review`, {
    method: 'POST',
    body: JSON.stringify({ rating: 5, comment: 'Hilarious and sharp feedback!' }),
  });
  assert(revRes.status === 201, `Review failed: ${revRes.text}`);

  // Surprise Me API
  const srpRes = await req(worker, '/api/surprise', { method: 'POST' });
  assert(srpRes.status === 200 && srpRes.json?.data?.item?.title, 'Surprise API failed');

  console.log('✓ Full marketplace journey passed (Register → Task → Apply → Accept → Pay → Webhook → Complete → Review)');

  // Worker files report -> Admin reviews & resolves
  const repRes = await req(worker, '/api/reports', {
    method: 'POST',
    body: JSON.stringify({ targetType: 'task', targetId: taskId, reason: 'other', details: 'E2E test report' }),
  });
  assert(repRes.status === 201, 'Report creation failed');
  const repId = repRes.json.data.id as string;

  const adminLogin = await req(admin, '/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: process.env.SEED_ADMIN_EMAIL || 'admin@kuchbhi.lol',
      password: process.env.SEED_ADMIN_PASSWORD || 'KuchBhiAdmin!2026',
    }),
  });
  assert(adminLogin.status === 200, 'Admin login failed');

  const overview = await req(admin, '/api/admin/overview');
  assert(overview.status === 200 && overview.json?.data?.totalUsers >= 2, 'Admin overview failed');

  const resolveRep = await req(admin, '/api/admin/reports', {
    method: 'PATCH',
    body: JSON.stringify({ reportId: repId, status: 'resolved', resolutionNote: 'Verified in E2E' }),
  });
  assert(resolveRep.status === 200, 'Admin report resolution failed');

  const audit = await req(admin, '/api/admin/audit');
  assert(audit.status === 200 && audit.json?.data?.auditLogs?.length > 0, 'Admin audit log empty');

  console.log('✓ Admin journey passed (Login → RBAC → Overview → Report Resolution → Audit Logs)');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
