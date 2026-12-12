# doFirst

**Do what matters. First.**

doFirst is a local-first time management app for iOS and Android. It brings three techniques into one flow:

- **Prioritize** with the Eisenhower Matrix
- **Plan** with time blocking
- **Focus** with the Pomodoro technique
- **Review** with insights computed from your own history

There is no account, backend, subscription, ads or AI. Everything is stored in SQLite on the device and works offline.

<p>
  <img src="docs/screenshots/light-today.png" width="200" alt="Today screen" />
  <img src="docs/screenshots/light-matrix.png" width="200" alt="Eisenhower Matrix" />
  <img src="docs/screenshots/light-planner.png" width="200" alt="Time-blocking planner" />
  <img src="docs/screenshots/dark-focus.png" width="200" alt="Focus timer in dark mode" />
</p>
<p>
  <img src="docs/screenshots/light-tasks.png" width="200" alt="Task list" />
  <img src="docs/screenshots/dark-insights.png" width="200" alt="Insights in dark mode" />
</p>

## Features

| Screen | What it does |
| --- | --- |
| **Today** | Greeting and date. A "right now" card answers *what should I work on?*: the running session, then the current block, then the top-ranked task. Also shows daily progress (done/total, focus minutes, sessions), quick add, your top 3 priorities and today's schedule. Settings and Insights open from the header. |
| **Tasks** | Full CRUD: title, notes, due date, optional time, priority, estimate, category and quadrant, with created/updated timestamps. Search, filters (quadrant, priority, category, due), sorting (smart, due, priority, created, title) and grouping by due date. |
| **Matrix** | A 2×2 for Q1 Do first, Q2 Schedule, Q3 Delegate and Q4 Eliminate. Each quadrant has a count, description and add button. A triage tray sorts unsorted tasks with one tap, and an action sheet lets you move, edit, complete, focus or schedule a task. On narrow phones the grid becomes a single column. |
| **Planner** | Hourly timeline with a current-time line. Day navigation by arrows, week strip or calendar. Tap an empty time to create a block, or tap a block to edit it. Overlapping blocks sit side by side with a warning. Shows total planned time. An unscheduled-tasks sheet can place a task in the next free slot with one tap. |
| **Focus** | Pomodoro timer (25/5/15 by default, long break after 4). Start, pause, resume, reset and skip. Pick a task, see progress and cycle dots, and get a completion banner, haptics and a notification. Keeps the screen awake while running and shows recent session history. |
| **Insights** | Today and this-week stats with honest deltas: no percentage when there is no baseline. Shows your streak, focus minutes, tasks completed and daily completion rate over 7, 14 or 30 days, plus when you focus best and a full daily table. Every number comes from SQLite. With no history yet, it shows an empty state. |
| **Settings** | Theme (System/Light/Dark), timer lengths, long-break interval, planner day start and end, week start, notification permission and toggles, block reminder lead time and haptics. Also categories, JSON export via the share sheet, and reset all data. |

## Getting started

Requirements: **Node.js 22.13+** (the persistence tests use Node's built-in `node:sqlite`) and npm.

```bash
npm install
npm start            # Expo dev server
npm run android      # open on an Android device or emulator
npm run ios          # open on the iOS simulator (macOS)
npm run web          # browser preview (SQLite runs as WebAssembly)
```

`expo-dev-client` is installed, so `npm start` targets a development build by default. You have two options:

- **Expo Go:** everything doFirst uses is included in Expo Go for SDK 58. Press `s` in the terminal to switch to Expo Go, or run `npx expo start --go`.
- **Development build:** run `eas build --profile development`, or `npx expo run:android` / `npx expo run:ios` with native toolchains installed.

### Quality checks

```bash
npm test             # Jest: domain logic, timer engine, timer store, SQLite persistence
npm run typecheck    # TypeScript strict
npm run lint         # ESLint (eslint-config-expo)
npm run check        # all three
```

### Builds (EAS)

`eas.json` defines three profiles:

- `development`: dev client, internal distribution
- `preview`: internal distribution, Android APK
- `production`: store builds with auto-incremented build numbers

```bash
eas build --profile preview --platform android
eas build --profile production --platform all
```

The bundle identifier and package name are both `app.dofirst.mobile`. Change them in `app.json` before publishing under your own account. To regenerate the icons and splash images from the vector mark, run `node scripts/generate-assets.js` (requires Playwright).

## Architecture

```
src/
  app/          Expo Router routes: (tabs)/ for Today, Tasks, Matrix, Planner, Focus;
                stack screens for task-editor, block-editor, settings, analytics, categories
  components/   ui/ (design-system primitives) and feature folders (tasks, matrix, planner, focus, …)
  domain/       Pure, tested business logic: tasks and ranking, quadrants, planner layout,
                timer engine, analytics, settings normalization
  data/         SQLite repositories (one per table) plus row mappers and errors
  lib/db/       Database wrapper (serialized queue, atomic transactions) and migrations
  state/        Zustand stores (settings, timer, clock), live queries, mutations
  services/     Notifications, haptics, data export
  theme/        Design tokens (colour, spacing, type, motion) and the theme provider
```

**Data flow.** Screens read through `useLiveQuery(topics, key, query)`, which runs a repository function against SQLite. Mutations in `state/actions.ts` write to SQLite first, then call `invalidate(topic)`, and every query that depends on that topic refetches. Nothing essential lives only in memory.

**Database.** expo-sqlite with WAL and foreign keys. Schema migrations are versioned with `PRAGMA user_version` and run in transactions; an app that finds a newer schema than it knows refuses to open it. The tables are:

- `tasks`
- `categories`
- `time_blocks`
- `focus_sessions`
- `app_settings`
- `timer_state`

The schema has CHECK constraints and indexes. Deleting a task or category sets the foreign keys that point to it to NULL. All statements go through one serialized queue, so transactions (`BEGIN IMMEDIATE`) are atomic even with concurrent callers.

### Timer engineering

The Pomodoro timer (`src/domain/timer.ts`) is a pure state machine driven by timestamps:

- A running session stores `endsAt`, and remaining time is always `endsAt - now`. No interval counts down.
- Paused sessions store `remainingMs`. Resuming sets a new `endsAt`.
- Every state change is saved to the `timer_state` table, in the same transaction as any session it records.
- On launch and whenever the app returns to the foreground, `reconcile` settles a session that ended while the app was backgrounded, locked or killed. It records the session at its real end time.
- A local notification is scheduled for `endsAt` when a session starts, and cancelled on pause, reset or skip. This is the only alert path when the app is not running.
- The 1-second check while a session is running only decides how quickly the UI notices the end. Display ticks (250 ms on the Focus screen) only re-render.
- If the device clock jumps backwards, a session never shows more than its full length.

`src/state/__tests__/timerStore.test.ts` covers this with a real SQLite file. "Restarting the app" closes the database and loads a fresh copy of the store module. The tests check that running and paused sessions survive restarts and that sessions finished while closed are recorded at their real end time.

### Notifications

Timer alerts and block reminders are local notifications. Block reminders are rebuilt for today and the next two days after every planner change and whenever the app becomes active. Android uses two channels, *Focus timer* and *Block reminders*. The app asks for permission the first time you start a session; if it's denied, Settings explains how to turn notifications back on.

## Project status

All seven stages are complete:

- [x] Stage 1: Foundation (Expo SDK 58, TypeScript strict, Expo Router, design tokens, UI kit, SQLite layer, Today screen)
- [x] Stage 2: Task management (CRUD, search, filter, sort, categories)
- [x] Stage 3: Eisenhower Matrix
- [x] Stage 4: Time-blocking planner
- [x] Stage 5: Pomodoro focus timer
- [x] Stage 6: Insights and Settings
- [x] Stage 7: QA

What was checked:

- **Tests:** 82 Jest tests in 11 suites. They cover the timer engine, the timer store across restarts, task ranking, filtering and grouping, planner overlap/layout/free slots, analytics, settings normalization, dates and chart scales. Repository tests run against real SQLite: migrations, constraints, foreign-key behaviour, transaction atomicity, export/reset and file reopen.
- **Static checks:** `tsc --noEmit` and `expo lint` are clean.
- **Native bundles:** `expo export` produces Android and iOS Hermes bundles.
- **Browser run:** the web build was driven with Playwright at 390 px and 320 px widths, in light and dark themes. The run created tasks, triaged them, scheduled blocks (including overlaps), ran full focus sessions with a simulated clock and checked Insights, with no runtime errors.
- **expo-doctor:** 18 of 20 checks pass. The other two need network access to Expo's API and React Native Directory, which the build sandbox blocked.

## Known limitations

- **Not yet run on a phone.** The app has not been run on a physical device or an iOS/Android simulator; verification so far is the browser run and the tests above. Test notification timing, haptics, keep-awake and the native date/time pickers on real devices before release.
- **Late alerts on Android.** Notifications use the system's inexact (battery-friendly) scheduling and may arrive a little late under Doze. The in-app timer is always exact.
- **Wall-clock based timer.** Moving the device clock forward ends a session early.
- **No midnight blocks.** Time blocks cannot cross midnight; split them into two blocks.
- **Export only.** There is no import yet, and no recurring tasks.
- **Limited web version.** Web is a preview target: notifications and haptics are not available there.

## Privacy

doFirst stores all data in a SQLite database on your device. It has no analytics, tracking or network calls. Export creates a JSON file that you share only where you choose; **Settings → Reset all data** deletes everything.
