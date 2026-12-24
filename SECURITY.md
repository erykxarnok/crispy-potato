# Security

## In place

- **Access:** row-level security on every table; signed-out visitors have no access. Grants are listed one by one, down to
  columns, so clients can't change roles, account status, review state, progress or entitlements.
- **Privileged functions** have a fixed search path and check the caller. Helpers are in a schema the API doesn't expose.
- **Premium** is read from server records with an end date. Billing problems, refunds and expiry remove access.
- **Sessions** are stored in the Android Keystore or iOS Keychain. Android backup is off.
- **Passwords** need 10 characters. A reset signs out every other device.
- **Account deletion** asks for the password again, and removes the account and all its records.
- **Video** links are signed on the server and expire after two hours.
- **Audit log:** role changes, suspensions, settings, content and entitlement changes. Only admins can read it.
- **Secrets:** none in the repository. Local ones are generated on each machine and ignored by Git.
- **Errors** shown to people never include technical details.

## Before launch

| Item | Why |
| --- | --- |
| Turn on CAPTCHA and leaked-password protection in Supabase Auth | Stops automated sign-ups and reused passwords |
| Set up an email provider | Supabase's built-in email is only for testing |
| Require two-factor sign-in for staff | Planned with the admin dashboard |
| Publish legal documents and have them reviewed | Terms, privacy policy, liability and minimum age. The app shows "not published yet" |
| Decide a minimum age | The app doesn't ask for age today |
| Rate-limit `lesson-playback` | It relies on Supabase's platform limits today |

## Known limits

- Practice time comes from the learner's phone. It is capped, and only affects their own records.
- A signed video link can be shared until it expires. DRM would be needed to prevent that.
- Without a limit on devices, one Premium account can be shared.

Report a problem privately to the repository owner, not in a public issue. **This repository is public**: never put
credentials, unpublished lessons or instructor documents in it.
