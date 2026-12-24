# STRIKECODE

Self-defence and martial arts training. *Master the skill. Own the discipline.*

This repository holds the mobile app, the backend and the logic they share. The admin dashboard is the next
phase. For what is done, tested and still missing, see [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

| Path | What it is |
| --- | --- |
| `apps/mobile` | React Native app (Expo SDK 58, Expo Router, TypeScript) |
| `packages/core` | Shared logic and database types: plans, timers, milestones, validation |
| `supabase` | PostgreSQL migrations, access policies, Edge Functions, sample seed, database tests |
| `e2e` | Learner journeys in a real browser |
| `scripts/local-backend.mjs` | Runs the backend on your computer |

## Run it locally

You need Node 22.18 or newer and Docker.

```sh
npm install
npm run db:up       # Postgres, Auth and the API in Docker, with migrations and sample content
npm run backend     # leave this running; it prints the two settings the app needs
```

Copy `apps/mobile/.env.example` to `apps/mobile/.env`, paste the two printed settings, then:

```sh
npm run mobile      # press w for the browser, or a for an Android emulator
```

Emails (sign-up and reset codes) arrive in the local inbox at http://127.0.0.1:54324.

The app can't run in Expo Go on SDK versions other than its own; use a development build on a real phone. A phone
also can't reach `127.0.0.1` on your computer, so point it at a hosted Supabase project.

To rebuild the database after changing a migration: `npm run db:reset`. To remove it: `npm run db:down`.

## Check it

```sh
npm run check       # types, lint, unit and component tests
npm run test:db     # access policies against the real database (needs db:up)
npm run test:e2e    # full journeys in a browser (needs db:up and backend)
```

## Documents

[Architecture](ARCHITECTURE.md) · [Database](DATABASE.md) · [API](API.md) · [Security](SECURITY.md) ·
[Testing](TESTING.md) · [Deployment](DEPLOYMENT.md) · [Status](IMPLEMENTATION_STATUS.md)
