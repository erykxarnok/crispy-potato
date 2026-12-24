# Database

PostgreSQL 17 on Supabase. Migrations are in `supabase/migrations` and are applied in name order.

| Migration | Contents |
| --- | --- |
| `…0100_foundation` | Profiles, preferences, roles, settings, audit log, permission helpers |
| `…0200_content` | Categories, instructors, courses, lessons, video, programmes, quizzes, publishing rules |
| `…0300_learning` | Enrolments, progress, sessions, bookmarks, achievements, entitlements, notifications, support |
| `…0400_access` | Row-level security, grants, read views |
| `…0500_reference_data` | The five categories and the achievement rules |

## Tables

- **People:** `profiles`, `user_preferences`, `user_disciplines`, `user_roles`
- **Content:** `categories`, `courses`, `course_prerequisites`, `course_instructors`, `lessons`, `lesson_content`,
  `lesson_steps`, `lesson_videos`, `lesson_video_sources`
- **Instructors:** `instructors`, `instructor_disciplines`, `instructor_credentials`, `instructor_credential_reviews`
- **Programmes:** `programmes`, `programme_days`, `programme_lessons`
- **Quizzes:** `quizzes`, `quiz_questions`, `quiz_answers`, `quiz_answer_keys`, `quiz_attempts`
- **Training:** `enrollments`, `lesson_progress`, `training_sessions`, `bookmarks`, `achievements`, `user_achievements`
- **Business:** `subscription_entitlements`, `notification_records`, `support_requests`
- **System:** `app_settings`, `audit_logs`

Quizzes, programmes and notifications have their tables and rules, but no screens or sending yet.

## Who can do what

| | Learner | Content editor | Support | Admin |
| --- | --- | --- | --- | --- |
| Published content | read | read | read | read |
| Drafts | – | read, write | – | read, write, delete |
| Paid teaching | with Premium | read | with Premium | read |
| Own records | read | read | read | read |
| Other people's profiles, support requests, subscriptions | – | – | read | read |
| Verify credentials, record reviews, grant roles, read the audit log | – | – | – | yes |

Signed-out visitors can read nothing. Suspended accounts lose content and actions at once, staff included; they can still
read their own records and ask for support.

## Publishing rules

1. A lesson starts as a draft.
2. An administrator records that an instructor reviewed it (`record_lesson_review`). The instructor needs a credential
   that an administrator verified, with a written note of the evidence (`review_credential`).
3. The lesson can then be published if it has safety notes, at least one step, and a video that is ready (when it has one).
4. Changing the title, safety notes, steps, content or video removes the review and takes the lesson offline again.
5. A course needs one published lesson and safety information. A programme needs every day planned, using only published
   lessons.
6. Rows marked `is_sample` can never be published. They are visible only while `app_settings.show_sample_content` is on.
   It is off by default; the seed script turns it on for development.

If a credential expires later, lessons already published stay published. The admin dashboard should flag these.

## Sample content

`supabase/seed.sql` is demonstration content for development. It names no instructor, has no video and has not been
reviewed. Never run it in production.

## Changing the schema

Add a new migration; never edit one that has been applied to a hosted project. Then run `npm run db:reset` and
`npm run test:db`, and update `packages/core/src/database.types.ts` (`supabase gen types typescript`).
