# Deployment

Nothing has been deployed. These are the steps for when the owner approves it.

## 1. Supabase project

1. Create a project for STRIKECODE only, in the region closest to your first market. The region can't be changed later.
2. Apply the migrations: `supabase link --project-ref <ref>`, then `supabase db push`. Do **not** run `seed.sql` in production.
3. Authentication > Sign in: confirm email on, minimum password length 10, code length 6.
4. Authentication > Emails: connect an email provider. In the **Confirm signup** and **Reset password** templates, include
   `{{ .Token }}`. The app asks for this code, and Supabase's default templates may contain only a link.
5. Create the first administrator: register in the app, then run this once in the SQL editor:

   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = '<your email>';
   ```

6. Run Supabase's security advisor and resolve what it reports.

## 2. Video

1. Create a Mux (or Cloudflare Stream) account and a signing key. Use **signed** playback only.
2. Set the values in `.env.example` as function secrets.
3. `supabase functions deploy lesson-playback`

## 3. Mobile app

1. Give the build `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` as EAS environment variables.
2. Link a new EAS project for STRIKECODE. The previous app's project must not be reused.
3. Confirm the app id. `com.strikecode.app` is provisional and can never change after the first store release.

EAS build profiles, store listings and iOS signing belong to phase 5.
