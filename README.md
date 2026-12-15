# doFirst

**Do what matters. First.**

doFirst is a local-first time management app for iOS and Android. It brings three techniques into one flow:

- **Prioritize** with the Eisenhower Matrix
- **Plan** with time blocking
- **Focus** with the Pomodoro technique
- **Review** with insights computed from your own history

A daily rhythm wraps around the work: a morning check-in (energy, an intention and your top three) and an evening reflection that decides what happens to unfinished tasks.

There is no account, backend, subscription, ads or AI. Everything is stored in SQLite on the device and works offline.

<p>
  <img src="docs/screenshots/light-today.png" width="200" alt="Today screen" />
  <img src="docs/screenshots/light-matrix.png" width="200" alt="Eisenhower Matrix with the sort quiz" />
  <img src="docs/screenshots/light-planner.png" width="200" alt="Time-blocking planner" />
  <img src="docs/screenshots/light-focus.png" width="200" alt="Focus timer" />
</p>
<p>
  <img src="docs/screenshots/light-insights.png" width="200" alt="Insights overview" />
  <img src="docs/screenshots/light-trends.png" width="200" alt="Insights trends with the consistency chart" />
  <img src="docs/screenshots/light-tasks.png" width="200" alt="Task list" />
  <img src="docs/screenshots/dark-today.png" width="200" alt="Today in dark mode" />
</p>

Every screen in [light](docs/showcase/every-screen-light.jpg) and [dark](docs/showcase/every-screen-dark.jpg), and showcase boards for each step of the flow: [Prioritize](docs/showcase/01-prioritize.jpg), [Plan and focus](docs/showcase/02-plan-focus.jpg), [Review](docs/showcase/03-review.jpg), [Details](docs/showcase/04-details.jpg), [Settings and planning](docs/showcase/05-settings-planning.jpg), [Dark](docs/showcase/06-dark.jpg) and [more dark](docs/showcase/07-dark-more.jpg).

## Features

| Screen | What it does |
| --- | --- |
| **Today** | Greeting (with your name, if you set one) and date. A rhythm card invites the morning check-in, then shows your energy and intention; from 5 pm it invites the evening reflection, then shows how the day went. Two tiles answer *what do I do first?*: the pink tile shows the running session, the current block or the top-ranked task, and the teal tile runs the timer in place. Below: a quick-add card with due-date and quadrant chips, today's progress (done/total, focus time, sessions), tabs for your ranked priorities (your check-in picks first), the day's schedule and what you finished, a Follow up list of hand-offs that are due back, your matrix at a glance, and a daily quote. Settings and Insights open from the header. |
| **Tasks** | Full CRUD: title, notes, due date, optional time, priority, estimate, category and quadrant, with created/updated timestamps. Search, filters (quadrant, priority, category, due), sorting (smart, due, priority, created, title) and grouping by due date. Status filter for Active, Waiting (delegated), Done and All. A task can be delegated, taken back, let go (archived) or restored from its editor. |
| **Matrix** | A 2×2 of pastel tiles for Q1 Do first, Q2 Schedule, Q3 Delegate and Q4 Eliminate, each with a count, description, top tasks and an add button. A yes-or-no sort quiz ("Is it important?", "Is it urgent?") files unsorted tasks, or you can pick a quadrant directly. An action sheet lets you move, edit, complete, focus, schedule, delegate or let go of a task. Delegated tasks show who has them ("→ Sam"); Eliminate can let go of all its tasks at once. On narrow phones the grid becomes a single column. |
| **Planner** | Hourly timeline with a current-time line. Day navigation by arrows, week strip or calendar. A "next block" card shows what is on now or next and starts a focus session for it (or, while a session runs, opens the timer). Tap an empty time to create a block, or tap a block to edit it. Overlapping blocks sit side by side with a warning. Shows total planned time. An unscheduled-tasks sheet can place a task in the next free slot with one tap. |
| **Focus** | Pomodoro timer (25/5/15 by default, long break after 4) on a curved header whose colour follows the phase. Start, pause, resume, reset and skip. Pick a task, or type a new one and start right away; see progress and cycle dots, and get a completion banner, haptics and a notification. Keeps the screen awake while running and shows recent session history. |
| **Insights** | A performance tracker in two tabs. **Overview:** this week's tasks, focus time and pomodoros against the same days last week (no percentage when there is no baseline), a one-word monthly result based on how many due tasks you finished, your streak with the week as dots, and the tasks you focused on most. **Trends:** focus consistency, tasks completed and completion rate over 7, 14 or 30 days with a dashed average line, when you focus best, and a full daily table. Every number comes from SQLite. With no history yet, it shows an empty state. |
| **Delegate** | Hand a task to someone with an optional follow-up date (tomorrow, in 3 days, next week, in 2 weeks). Recent names are offered as chips. Delegated tasks leave your own ranking, planner backlog and focus suggestions, and come back to Today under Follow up on the follow-up date (or the due date). |
| **Archive** | Letting go of a task (Eliminate) archives it instead of deleting it: it leaves every list, the matrix, planner backlog and suggestions, and its time blocks keep its name. The Archive screen (Settings → Archive) restores a task or empties the archive for good. |
| **Check-in** | Each morning: rate your energy (Low, Steady, High) for a short piece of advice, write what would make today a win, and pick up to three tasks (or add one). The picks lead My priorities and the "do first" tile in the order you chose. Edit it any time that day. |
| **Reflection** | Each evening: a summary built from what was recorded (tasks done, focus time, pomodoros, picks done), a 1–5 rating, what went well and what to change. Every task still open from today can be kept, moved to tomorrow or let go, in one step. |
| **Settings** | An optional first name for the greeting, theme (System/Light/Dark), timer lengths, long-break interval, planner day start and end, week start, notification permission and toggles, **Precise timer alerts** on Android, block reminder lead time and haptics. Also categories, the archive, JSON export via the share sheet, restore from a backup file, and reset all data. |
| **Backup** | Export writes every table to a JSON file. Restore picks such a file, checks it, shows what it holds and asks before replacing this device's data in one transaction. Backups from older versions restore with the newer fields filled in; files that are not doFirst backups, come from a newer app version or are damaged are refused with a plain message, and nothing changes. |

## Design

The interface is calm and soft: a mint-grey canvas, white rounded cards, a deep-teal accent and pastel tiles (pink for Do first, lavender for Schedule, sky for Delegate, grey for Eliminate). Controls are pills and round buttons, and the bottom bar is a floating pill whose active tab expands into a label. Type is set in [Jost](https://fonts.google.com/specimen/Jost) (SIL Open Font License), with tabular figures for timers and stats. The hand-drawn doodles (candle, brain, paper plane, stones, faces and so on) are original SVG drawings in `src/components/ui/Doodle.tsx`.

Layouts adapt to narrow phones (320 pt): the matrix becomes one column, the most-focused tiles become rows, and steppers move under their labels.

Every colour pair is checked for contrast (4.5:1 for text) in both themes. Charts follow one rule: a single series in a context grey, with the selected bar in the accent colour and a direct label, plus a labelled dashed line for the average. Each bar is its own accessible element, and a table under the charts lists every number.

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

The project is linked to EAS as `@erykxarnok/dofirst` (`extra.eas.projectId` and `owner` in `app.json`). EAS manages the Android signing keystore (remote credentials) and the version code (`appVersionSource: remote`, starting at 1).

The bundle identifier and package name are both `app.dofirst.mobile`. To regenerate the icons and splash images from the vector mark, run `node scripts/generate-assets.js` (requires Playwright).

## Architecture

```
src/
  app/          Expo Router routes: (tabs)/ for Today, Tasks, Matrix, Planner, Focus;
                stack screens for task-editor, block-editor, check-in, reflect, archive,
                settings, analytics, categories
  components/   ui/ (design-system primitives) and feature folders (tasks, matrix, planner, focus, …)
  domain/       Pure, tested business logic: tasks, ranking and delegation, quadrants,
                planner layout, timer engine, analytics, the daily rhythm, settings
  data/         SQLite repositories (one per table), row mappers, errors and the backup format
  lib/db/       Database wrapper (serialized queue, atomic transactions) and migrations
  state/        Zustand stores (settings, timer, clock), live queries, mutations
  services/     Notifications, haptics, data export and restore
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
- `daily_checkins`, `daily_focus_tasks` (the check-in picks) and `daily_reflections`

The schema has CHECK constraints and indexes. Deleting a task or category sets the foreign keys that point to it to NULL. Migration v2 adds a trigger that, before a task is deleted, copies its title into any linked time block that has no title of its own, so scheduled blocks keep their name, time and notes. Migration v3 adds delegation (`delegated_to`, `delegated_at`, `follow_up_date`) and `archived_at` to tasks, plus the three daily tables. All statements go through one serialized queue, so transactions (`BEGIN IMMEDIATE`) are atomic even with concurrent callers.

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

#### Precise timer alerts (Android)

Android may hold normal notifications back to save battery (Doze, battery saver), so the end of a session could arrive a few minutes late. The app declares `SCHEDULE_EXACT_ALARM` (never `USE_EXACT_ALARM`, which `app.json` blocks) and uses it only for the focus timer's alert:

- The app never asks at launch. Settings › Notifications › **Precise timer alerts** shows On, Off or Unavailable, explains why the access helps, and opens Android's *Alarms & reminders* screen for doFirst. When access is already allowed, the row opens the app's system settings so the user can turn it off.
- The timer alert is scheduled with `delivery: 'alarmClock'` (expo-notifications 58.1.11), which uses `AlarmManager.setAlarmClock()` when access is allowed. While a session runs, Android shows an alarm icon in the status bar. Without access, expo-notifications falls back to normal inexact scheduling by itself.
- **Block reminders always use normal scheduling.** expo-notifications makes every alarm exact once access is allowed, so `patches/expo-notifications+58.1.11.patch` (applied by `patch-package` on `npm install`) adds an opt-out: a notification whose data has `inexactAlarm: true` always uses `setAndAllowWhileIdle`. Block reminders set that flag on Android. The patch is tied to that exact version; `patch-package` fails loudly if expo-notifications is upgraded, and the patch must then be checked against the new native code.
- **The patch only takes effect because expo-notifications is built from source.** Expo SDK 58 links most modules from prebuilt AARs in their `local-maven-repo`, and a prebuilt AAR contains the unpatched code. `package.json` sets `expo.autolinking.android.buildFromSource: ["expo-notifications"]` so Gradle compiles the patched source. `src/services/__tests__/nativeBuildConfig.test.ts` runs the real autolinking resolver and fails if any patched module would be taken prebuilt.
- `app.json` also blocks `SYSTEM_ALERT_WINDOW`, which Expo's template adds but doFirst never uses (only React Native's debug performance monitor draws over other apps). Debug builds keep it through their own manifest.
- Revoking the access makes Android stop the app and delete its exact alarms, and Android sends no broadcast for that. So on launch, and whenever the app returns to the foreground with a changed permission state, `src/state/notificationRecovery.ts` reschedules the running timer's alert (exact or normal, whichever is now allowed) and rebuilds block reminders. iOS behaviour is unchanged.

## Project status

All seven stages are complete:

- [x] Stage 1: Foundation (Expo SDK 58, TypeScript strict, Expo Router, design tokens, UI kit, SQLite layer, Today screen)
- [x] Stage 2: Task management (CRUD, search, filter, sort, categories)
- [x] Stage 3: Eisenhower Matrix
- [x] Stage 4: Time-blocking planner
- [x] Stage 5: Pomodoro focus timer
- [x] Stage 6: Insights and Settings
- [x] Stage 7: QA
- [x] Delegate workflow
- [x] Eliminate / archive workflow
- [x] Daily check-in
- [x] End-of-day reflection
- [x] Backup import and restore

What was checked:

- **Tests:** 183 Jest tests in 21 suites. They cover precise timer alerts (permission states, fallback scheduling, recovery and rescheduling after the access changes, iOS unchanged), the native build configuration (patched modules built from source, Android permissions), delegation, follow-ups and archive rules, check-in picks and the day review, the timer engine, the timer store across restarts, task ranking, filtering and grouping, quadrant mapping, planner overlap/layout/free slots, analytics and insights (monthly result, most-focused tasks, week dots, daily quotes), settings normalization, dates and chart scales. Repository tests run against real SQLite: migrations, constraints, foreign-key behaviour, transaction atomicity, export/reset, backup restore (round trip, older versions, refused files, rollback on failure), check-ins and reflections, file reopen, upgrading v1 and v2 databases, and deleting a scheduled task. Screen actions report database failures to the user instead of failing silently.
- **Static checks:** `tsc --noEmit` and `expo lint` are clean.
- **Native bundles:** `expo export` produces Android and iOS Hermes bundles.
- **Browser run:** the web build was driven with Playwright at 390 px and 320 px widths, in light and dark themes. The run created tasks, triaged them, scheduled blocks (including overlaps), ran full focus sessions with a simulated clock and checked Insights, with no runtime errors. For the redesign, a second run used a simulated clock to live through two weeks of use (tasks, completions, focus sessions at different hours) and then captured every screen in both themes and re-checked them at 320 px. Each new workflow (delegate, archive, check-in, reflection, backup restore) has its own browser run, and a database created by the previous (schema v2) build was opened with the current build to confirm the upgrade keeps every task and block.
- **expo-doctor:** 18 of 20 checks pass. The other two need network access to Expo's API and React Native Directory, which the build sandbox blocked.

## Known limitations

- **Not yet run on a phone.** The app has not been run on a physical device or an iOS/Android simulator; verification so far is the browser run and the tests above. Test notification timing, haptics, keep-awake and the native date/time pickers on real devices before release.
- **Late alerts without "Alarms & reminders".** Android 14+ denies that access to new installs by default. Until the user allows it in Settings, timer alerts use inexact scheduling and may arrive late under Doze. Block reminders are always inexact by design. The in-app timer is always exact.
- **Precise alerts not yet tested on a device.** The patched expo-notifications scheduling code was compiled against the Android 16 framework and run on Robolectric (Android 16 and 11) with the library's real store, models and triggers; only AndroidX's `AlarmManagerCompat` and the notification dispatcher were stand-ins, because Google's Maven repository was not reachable. The full Gradle build has not been run. Check on a real Android 12+ phone that the timer alert arrives on time, that block reminders stay inexact, and that revoking the access and reopening the app restores the alert.
- **Wall-clock based timer.** Moving the device clock forward ends a session early.
- **No midnight blocks.** Time blocks cannot cross midnight; split them into two blocks.
- **No recurring tasks.**
- **Archived tasks keep their reminders.** A time block for a task you let go of stays on the planner, so its block reminder still fires until you delete the block.
- **Limited web version.** Web is a preview target: notifications and haptics are not available there.

## Privacy

doFirst stores all data in a SQLite database on your device. It has no analytics, tracking or network calls. Export creates a JSON file that you share only where you choose; restore reads a file you pick and sends it nowhere. **Settings → Reset all data** deletes everything.
