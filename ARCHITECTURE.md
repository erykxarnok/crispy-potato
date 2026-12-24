# Architecture

```
Mobile app ──► Supabase Auth          sign-up, sign-in, emailed codes
           ──► Supabase API ──► Postgres   row-level security and functions decide everything
           ──► Edge Function "lesson-playback" ──► signed link ──► Mux / Cloudflare Stream
```

## Decisions

**The database is the authority.** Policies and functions decide who may read a lesson, whether Premium is active and
what counts as progress. The app only displays the result. A modified app gains nothing.

**The client cannot write progress.** `start_lesson`, `save_lesson_position` and `complete_lesson` are the only ways
in. Streaks, course completion and achievements are computed in the same transaction.

**Lesson details and lesson teaching are separate tables.** Everyone can see a Premium lesson's title, length and safety
notes (`lessons`). The steps, description and mistakes (`lesson_content`, `lesson_steps`) need access. This lets
the app show an honest locked state without leaking paid content.

**Publishing needs a verified instructor.** This is a database rule, not a screen. See [DATABASE.md](DATABASE.md).

**Video sits behind an interface.** `VideoProvider` in `supabase/functions/_shared/video.ts` has a Mux and a Cloudflare
version. The app receives a signed link that expires after two hours and never sees provider identifiers.

**Emailed codes instead of links.** Confirming an address and resetting a password use a 6-digit code typed into the
app. Links that open apps are unreliable across email apps and phones.

**No global state library.** TanStack Query holds server data; React state holds the rest.

## Mobile app

| Folder | Holds |
| --- | --- |
| `src/app` | Routes only. `_layout.tsx` decides between sign-in, onboarding, suspended and the app |
| `src/features` | Pieces with product meaning: lesson video, practice timer, training plan, cards |
| `src/components` | Design system: text, buttons, cards, fields, icons |
| `src/lib` | Supabase client, session, queries, errors, storage |
| `src/theme.ts` | Design tokens: colour, type, spacing |

**Offline.** The catalogue (titles, summaries, safety notes) is kept on the device for seven days. Paid content and
personal records are not. Completing a lesson needs a connection. Videos can't be downloaded.

**Today's plan** (`packages/core/src/plan.ts`) contains lessons already completed today, then the next lessons of active
courses, then recommended courses, until the learner's daily minutes are used.

**Course prerequisites are advice, not a lock.** This is a product choice that can be changed.

## Why npm workspaces

The app and the coming admin dashboard share `packages/core`. Metro and Next.js both support npm workspaces, so no
extra build tool is needed. React is pinned once in the root `overrides`: two copies break the app.
