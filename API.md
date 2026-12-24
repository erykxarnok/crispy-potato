# API

The app talks to Supabase's REST API with the learner's token. Tables and views follow [DATABASE.md](DATABASE.md).

## Database functions (`POST /rest/v1/rpc/<name>`)

| Function | Who | Does |
| --- | --- | --- |
| `complete_onboarding(p_time_zone, …)` | learner | Saves training preferences. Everything but the time zone is optional. Also used by Settings |
| `can_open_lesson(p_lesson_id)` | learner | Whether this person may open the lesson now |
| `start_lesson(p_lesson_id)` | learner | Enrols in the course and opens progress |
| `save_lesson_position(p_lesson_id, p_seconds)` | learner | Remembers where the video stopped |
| `complete_lesson(p_lesson_id, p_practice_seconds)` | learner | Records a session. Returns `course_completed`, `streak_days`, `new_achievements`. A repeat within a minute is ignored |
| `my_training_summary()` | learner | Streak, totals and this week, in the learner's time zone |
| `has_premium_access()` | learner | Whether Premium is active now |
| `delete_my_account()` | learner | Deletes the account. Needs a password sign-in in the last 10 minutes |
| `review_credential(p_credential_id, p_decision, p_evidence_note)` | admin | Verifies or rejects a credential |
| `record_lesson_review(p_lesson_id, p_instructor_id)` | admin | Records an instructor's review |

Views: `course_overview` (courses with lesson count and minutes) and `instructor_profiles` (with `is_verified`).

## `POST /functions/v1/lesson-playback`

Body: `{ "lessonId": "<uuid>" }`. Returns `{ "url": "…", "expiresAt": <unix seconds> }`.

| Status | `error` | Meaning |
| --- | --- | --- |
| 400 | `invalid_lesson` | The id is missing or malformed |
| 401 | `not_signed_in` | No valid token |
| 403 | `no_access` | Unknown lesson, or it needs Premium |
| 404 | `video_not_available` | No video, or it is still processing |
| 503 | `video_not_configured` | The provider's signing keys are not set |
| 502 | `lookup_failed`, `playback_failed` | Temporary server problem |
