# KuchBhi (`kuchbhi.lol`) — Deployment & Maintenance Guide

## 1. Environment Variables
Copy `.env.example` to `.env.local` (or configure in Vercel / Cloudflare / Railway):

- **Required in Production**:
  - `NEXT_PUBLIC_APP_URL` — `https://kuchbhi.lol`
  - `TURSO_DATABASE_URL` — `libsql://<db>-<org>.turso.io`
  - `TURSO_AUTH_TOKEN` — Turso database auth token
  - `SESSION_SECRET` — 32+ byte random secret
  - `CRON_SECRET` — secret used by scheduled 7-day expiry job
  - `PAYMENT_WEBHOOK_SECRET` — webhook HMAC secret
- **Optional Integrations (cleanly degrade when unset)**:
  - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL` (Cloudflare R2 signed uploads)
  - `PAYMENT_PROVIDER=razorpay|stripe|mock` + respective `RAZORPAY_*` or `STRIPE_*` keys
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
  - `RESEND_API_KEY`, `EMAIL_FROM`

## 2. Database Migration & Admin Bootstrap
```bash
npm run db:migrate
```
Do **not** run `npm run db:seed` against production unless you explicitly want demo sample tasks (flagged `is_demo_seed = 1`). In production, register your admin account normally and promote its role to `super_admin` in Turso:
```sql
UPDATE users SET role = 'super_admin' WHERE email = 'you@kuchbhi.lol';
```

## 3. Seven-Day Content Expiry Cron
Schedule an hourly HTTP POST:
```bash
curl -X POST https://kuchbhi.lol/api/cron/expire \
  -H "Authorization: Bearer $CRON_SECRET"
```
Or run via CLI: `npm run jobs:expire`.

## 4. Going Live with Payments
1. Stay on `PAYMENT_PROVIDER=mock` in staging/dev.
2. Once Razorpay (India) or Stripe (International) merchant approval completes:
   - Point provider webhook to `https://kuchbhi.lol/api/webhooks/payments?provider=razorpay` (or `stripe`).
   - Set provider keys & webhook secret.
   - Flip `PAYMENT_PROVIDER=razorpay` (or `stripe`) and `NEXT_PUBLIC_PAYMENT_MODE=live`.
3. Never advertise regulated escrow unless legally licensed and supported by the payment provider.

## 5. Verification Commands
```bash
npm run typecheck
npm test
npm run build
```
