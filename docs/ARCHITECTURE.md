# KuchBhi (`kuchbhi.lol`) — Product & System Architecture

> "Life is boring. KuchBhi isn't."

## 1. Product Philosophy & Assumptions

KuchBhi is an unconventional 18+ social task marketplace launching in India with international currency/region support built into the schema.

**Key Assumptions Documented:**
1. **Age policy**: Strictly 18+. Every account confirms 18+ eligibility on signup. Dating & Meetup activities require explicit opt-in (`dating_opt_in`) and explicit mutual consent — the platform never auto-matches users for romantic or physical encounters.
2. **Payments & Escrow honesty**: KuchBhi never claims to operate regulated escrow. Paid tasks are modeled as platform-facilitated payment tracking with configurable commission (`commission_rate_bps`, default 10% = 1000 bps), provider-verified webhooks, completion confirmation, cancellation rules, and admin-assisted refunds.
3. **7-day public content lifecycle**: Published tasks stay publicly discoverable for a maximum of 7 days (`expires_at <= published_at + 7 days`). Query-time filters AND the scheduled cleanup job enforce expiry immediately. User accounts, payment transactions, webhook events, reviews, disputes, moderation logs, and security audit logs are preserved separately for legal and financial compliance.
4. **Local development fallbacks**: When external credentials (`TURSO_AUTH_TOKEN`, `R2_*`, `RAZORPAY_*`, `STRIPE_*`, `RESEND_API_KEY`, `GOOGLE_*`) are absent, the app runs against clean local adapters (libSQL local file, signed local disk uploads, HMAC-signed sandbox mock payment provider, DB-backed email outbox). The UI clearly labels sandbox/unconfigured external modes and never fakes live third-party integrations.

## 2. Architecture Overview

```
Browser / Mobile Web (Next.js 15 App Router, React 19, Tailwind CSS, Framer Motion)
   │
   ├── Server Components (SEO, public task pages, initial discovery feed)
   ├── Client Interactive Islands (Surprise Me box, filters, messaging, uploads, checkout)
   └── Route Handlers (/api/**)
          ├── CSRF Origin Check + Rate Limiter + Zod Validation
          ├── Auth & RBAC Middleware (DB-backed opaque session cookie)
          ├── Domain Services (src/lib/)
          │     ├── lifecycle.ts   — 7-day task state machine
          │     ├── expiry.ts      — scheduled cleanup job
          │     ├── payments/      — Provider interface (Mock | Razorpay | Stripe)
          │     ├── storage/       — R2 signed URLs + dev local disk adapter
          │     ├── email/         — Resend + DB email_outbox adapter
          │     ├── safety.ts      — content screening, block checks, consent rules
          │     └── audit.ts       — immutable audit logging
          └── Database Layer (src/db/ via @libsql/client → Turso libSQL)
```

## 3. Core Subsystems

### Authentication & Authorization
- Passwords hashed with `crypto.scryptSync` + per-user random salt, verified with `crypto.timingSafeEqual`.
- Opaque 256-bit random session tokens stored as SHA-256 hashes in `sessions` (`HttpOnly`, `SameSite=Lax`, `Secure` in production).
- Google OAuth 2.0 Authorization Code + PKCE + `state` verification.
- Email verification and password reset tokens hashed in `auth_tokens` with expiry & single-use enforcement.
- Roles: `user`, `support_agent`, `moderator`, `admin`, `super_admin` — enforced server-side on every protected route.
- Account deletion anonymizes PII while keeping financial/legal/audit records intact with referential integrity.

### Database Schema (Turso / libSQL)
26 normalized relational tables covering identity, profiles, marketplace tasks, media, applications, assignments, Surprise Me history, connections, blocks, messaging, transactions, payment events, reviews, notifications, email outbox, reports, moderation actions, audit logs, and platform settings. Full DDL lives in `src/db/schema.ts`.

### Payment State Machine
```
created → pending_payment → paid → completion_pending → settled
                │             │              │
                ▼             ▼              ▼
             failed       cancelled     disputed → refund_requested → refunded / partially_refunded
```
- Only verified provider webhooks (HMAC-SHA256 verified against raw body) or authorized server-side admin workflows mutate payment state.
- Clients can never set `status`, `net_amount_minor`, `commission_amount_minor`, or `paid_at`.
- `idempotency_key` prevents duplicate charges; `provider_event_id` UNIQUE prevents replay processing.

### 7-Day Content Lifecycle
```
draft → active (published_at, expires_at = min(deadline, now + 7d))
          ├── in_progress → completed
          ├── cancelled
          ├── expired (cron + query-time guard)
          └── removed (moderator/admin)
```

### Cloudflare R2 Signed Uploads
1. Authenticated client requests `POST /api/uploads/sign` with filename, MIME type, size (<= 5MB).
2. Server validates MIME allowlist (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), generates a random UUID storage key, and returns a short-lived signed PUT URL (R2 presigned URL in prod, HMAC-signed `/api/uploads/local` URL in dev).
3. Browser uploads directly to storage. Turso only stores the object metadata (`storage_key`, `public_url`, `mime_type`, `size_bytes`).

## 4. Extensibility (Weekly Release Architecture)
- Feature flags stored in `platform_settings.feature_flags` allow gradual rollout without code rewrites.
- Modular `src/lib/` domain services isolate payments, storage, email, recommendations, and notifications behind interfaces.
- Versioned additive SQL migrations in `src/db/schema.ts` support new tables (collections, leaderboards, group tasks, memberships, referrals, brand sponsorships) cleanly.
