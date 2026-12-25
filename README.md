# KuchBhi (`kuchbhi.lol`)

> **Life is boring. KuchBhi isn't.**

An unconventional 18+ social task marketplace built with Next.js 15, React 19, TypeScript, Tailwind CSS, Framer Motion, Turso (libSQL), Cloudflare R2 signed uploads, and pluggable webhook-verified payments (Mock Sandbox, Razorpay, Stripe).

## What Makes KuchBhi Different

- **Zero AI-slop poster aesthetic**: Asymmetric ransom-note hero, masking-tape pinned task cards, halftone paper grain, starburst seals, tilted hazard-stripe marquee, dark & light themes.
- **Healthy psychological engagement loops**:
  - **Surprise Me crate**: Variable-reward mystery box with anticipation spin, confetti burst, category/paid filters, save & remix into a real task.
  - **7-day scarcity burn-down**: Every public drop lives for at most 7 days with live countdown bars.
  - **Mystery Side Quest reveal**: Rip-the-tape curiosity gap backed by a real active task.
  - **First-Hour Stamp Card**: 5-step Zeigarnik completion loop.
- **Production-grade core**:
  - 26 normalized Turso/libSQL tables with foreign keys, CHECK constraints, and expiry indexes.
  - Auth with `scrypt` password hashing, DB-backed opaque `HttpOnly` sessions, email verification, password reset, Google OAuth 2.0 + PKCE, and anonymizing account deletion.
  - RBAC (`user`, `support_agent`, `moderator`, `admin`, `super_admin`) enforced on every server route.
  - Payment state machine with configurable platform commission, idempotency keys, HMAC-SHA256 webhook verification, and replay protection (never falsely claims escrow).
  - Signed image uploads (Cloudflare R2 in production, HMAC-signed local disk fallback with magic-byte validation in dev).
  - Real-time-polling messaging, read receipts, block/report controls, in-app + email notifications with preferences.
  - Full admin console (users, tasks, featured drops, reports queue, transactions/refunds, categories, commission & homepage banner settings, audit logs, 7-day expiry sweep).

## Quickstart

```bash
cp .env.example .env.local
npm install
npm run db:migrate
npm run db:seed       # optional local demo data (flagged is_demo_seed = 1)
npm run dev
```

Default seeded accounts (dev only):
- **Super Admin**: `admin@kuchbhi.lol` / `KuchBhiAdmin!2026`
- **Demo Users**: `ananya.demo@kuchbhi.lol`, `kabir.demo@kuchbhi.lol`, `meera.demo@kuchbhi.lol` / `DemoUser!2026`

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Run Vitest unit & integration suite |
| `npm run test:e2e` | Run live HTTP end-to-end journey test |
| `npm run db:migrate` | Apply Turso/libSQL schema & 14 categories |
| `npm run db:seed` | Seed local demo accounts & tasks |
| `npm run jobs:expire` | Run 7-day public content expiry sweep |

## Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Deployment & Maintenance](docs/DEPLOYMENT.md)
- [12-Week Post-Launch Roadmap](docs/ROADMAP.md)
