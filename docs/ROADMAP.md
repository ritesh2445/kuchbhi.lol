# KuchBhi (`kuchbhi.lol`) — Post-Launch Weekly Feature Roadmap

Core marketplace, Surprise Me, social discovery, payments, messaging, notifications, 7-day lifecycle, moderation, admin panel, SEO, and test suite ship in **v1.0**.

Each week after launch ships one substantial, modular feature gated behind `platform_settings.feature_flags`:

| Week | Feature | Architectural Hook |
|---|---|---|
| **Week 1** | AI-powered task recommendations | Extend `src/lib/recommendations.ts` with embedding similarity over `user_profiles.interests_json` + `surprise_history` |
| **Week 2** | Community challenges & leaderboards | Add `challenge_seasons` & `leaderboard_snapshots` tables; reuse `task_assignments` completion events |
| **Week 3** | User-created task collections | Add `collections` & `collection_items` tables referencing `tasks.id` |
| **Week 4** | Group tasks & collaborative challenges | Extend `task_assignments` with `max_participants` & group conversation fan-out |
| **Week 5** | Verified creator profiles | Add `verification_requests` table + badge display in `user_profiles` |
| **Week 6** | Location-based activity discovery | Add `lat`/`lng` bounding box indexes + opt-in city/radius filters |
| **Week 7** | Premium memberships | Reuse `PaymentProvider` interface with recurring `subscriptions` table |
| **Week 8** | Referral & reward system | Add `referrals` & `reward_ledger` tables triggered on first completed task |
| **Week 9** | Advanced personalization | Weighted feed ranker combining recency, distance, category affinity, and completion trust score |
| **Week 10** | Business & organization accounts | Add `organizations` & `org_members` linked to `users` and task ownership |
| **Week 11** | Sponsored tasks & brand challenges | Add `sponsorship_campaigns` with explicit `SPONSORED` UI disclosure badges |
| **Week 12** | International marketplace expansion | Multi-currency pricing display, Stripe live payouts, locale routing, regional safety rules |
