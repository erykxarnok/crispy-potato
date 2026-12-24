# Implementation status

Last updated: 24 December 2026. **Implemented** means the code exists. **Tested** means automated checks ran and passed.
**Configured** means connected to a real account. **Deployed** means live. **Blocked** needs something from outside.

| Area | Implemented | Tested | Configured | Deployed | Notes |
| --- | --- | --- | --- | --- | --- |
| Database schema and access policies | Yes | Yes, real Postgres | No | No | Needs a Supabase project |
| Sign-up, sign-in, reset, deletion | Yes | Yes, browser | No | No | No social login |
| Launch screen, onboarding, navigation | Yes | Yes, browser | – | No | |
| Home, Explore, categories, courses | Yes | Yes, browser | – | No | Sample content only |
| Lessons, practice timer, completion, bookmarks | Yes | Yes, browser | – | No | |
| Video playback | Yes | Partly, stand-in player | No | No | Blocked: provider account and approved videos |
| Progress, streaks, achievements, history | Yes | Yes | – | No | |
| Premium checks | Yes | Yes | – | No | Nothing can be bought yet |
| Support requests | Yes | Yes | – | No | Staff can't answer in an app yet |
| Instructor verification and publishing gate | Rules only | Yes | – | No | Screens come with the dashboard |
| Admin dashboard | No | | | | Phase 3 |
| Video upload | No | | | | Phase 3 |
| 7, 30 and 90-day programmes | Tables only | Publishing rules | | | Phase 4 |
| Quizzes | Tables only | | | | Phase 4 |
| Purchases and restoration (RevenueCat) | No | | | | Phase 4, blocked: store accounts |
| Certificates | No | | | | Needs a product decision |
| Notifications | Tables only | | | | Phase 4 |
| Analytics (PostHog), error reports (Sentry) | No | | | | Phase 5 |
| Android build | JavaScript bundle only | | No | No | Phase 5. Never run on a phone |
| iOS build | No | | No | No | Phase 5 |

## Phases

- [x] Phase 1: foundation
- [x] Phase 2: core mobile, except playback of a real video
- [ ] Phase 3: admin dashboard
- [ ] Phase 4: programmes, quizzes, subscriptions
- [ ] Phase 5: quality and release

## Next task

Phase 3: a Next.js admin dashboard in `apps/admin`, starting with staff sign-in and roles, then courses, lessons and
instructor verification.
