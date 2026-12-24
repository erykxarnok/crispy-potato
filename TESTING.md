# Testing

| Command | Covers | Needs |
| --- | --- | --- |
| `npm run typecheck`, `npm run lint` | Types and code rules | – |
| `npm test` | Shared logic, video signing, secure storage, error messages, video player | – |
| `npm run test:db` | Access policies, Premium states, publishing rules, streaks, account deletion | `db:up` |
| `npm run test:e2e` | A learner's whole journey in a phone-sized browser | `db:up`, `backend` |

**Database tests** run as the API would, with a real role and token claims, inside a transaction that is rolled back.
Prefer them for any rule about who may do what.

**Browser tests** use the real sign-up emails, the real API and no mocks. Set `E2E_SHOTS=<folder>` to save screenshots. The
steps build on each other, so after a failure the rest fail at once.

## Not covered

- Playback of a real video (no provider account or approved video yet). The player's behaviour is tested with a stand-in.
- Android and iOS devices: native video, secure storage and haptics need a check on a real phone.
- Purchases, admin journeys and programmes: not built yet.
