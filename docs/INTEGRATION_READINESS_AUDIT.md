# MANHUNT integration readiness audit

Audit date: 2026-12-09

Repository: `jakebdjrbejr/manhunt-website-build`

Audited branch: `build/platform-foundation`

This is an implementation handoff, not a release approval. No production database was changed and no APK was built.

## Current repository split

The repository currently has two materially different lines of work:

- `main` contains the Next.js website and the mini-game challenge-panel work merged in PR #8.
- `build/platform-foundation` contains the Expo Player app, the separate Expo DEV app, shared package and the original Supabase migration.

The mini-game work on `main` is not automatically present in `build/platform-foundation`. The foundation branch does not currently contain the migration `0004_multiplayer_challenges.sql` referenced by PR #8. Do not assume a preview on one branch represents the other branch.

## Findings on build/platform-foundation

### Player app

Present:
- Email/password sign-in and registration UI.
- Private/public lobby creation and joining.
- Lobby member list, readiness and host start controls.
- Game timer, leaderboard and profile UI.
- Emergency-stop and leave controls.
- A foreground-only location permission helper; it is not background tracking.

Not yet release-verified:
- No Android APK build or Samsung device test is recorded.
- Supabase credentials and live project integration are not verified.
- The app makes direct table reads and calls RPCs; the complete production schema/RLS behaviour needs a test project.
- No end-to-end test evidence is recorded for sign-up, joining, realtime updates, reconnect, leaving or emergency stop.

### DEV app

The DEV screen is more than a visual shell: it includes sign-in, a server-side access check, overview, announcements, reports, player moderation and stop-game actions.

However, `apps/dev-app/src/lib/api.ts` invokes a Supabase Edge Function named `manhunt_api`, and the audited branch contains no `supabase/functions/manhunt_api` implementation. The branch also contains only `supabase/migrations/0001_manhunt_schema.sql`. Therefore the DEV UI must not be treated as operational until the Edge Function, required migrations, server-side authorization and audit logging exist and are tested.

DEV actions currently expected by the UI:
- `admin_status`
- `admin_overview`
- `publish_announcement`
- `update_report`
- `moderate_player`
- `stop_game`

Every privileged action must be authorised server-side on every request. Never trust a client-side `allowed` flag, an email string supplied by the app, or a hidden button as authorization. Keep service-role credentials server-side. Require verified owner identity, MFA, trusted-device controls and append-only audit records before enabling this console.

### Database and gameplay safety

Migration `0001_manhunt_schema.sql` defines the core profile, game, membership, catch, results, announcement, report and notification tables, plus game RPCs. It uses internal `hunter`/`hider` roles and catch-report flows, while the current mobile UI describes a stationary checkpoint/clue activity.

Do not expose or extend real-world chase, pursuit, physical catch or live player-location features. Before any public release, align the database and UI around a stationary, supervised clue/checkpoint activity:
- No live player coordinates or movement trails visible to other participants or admins.
- No background location collection.
- No chase, hiding-from-people, physical contact or player interception mechanics.
- Location, if later used, must be optional, foreground-only and limited to a coarse venue/safety-boundary check; never publish a participant's precise position.
- Provide a clear leave action and emergency stop, and test that they work even when network requests fail or reconnect is needed.
- Only use agreed public venues, with appropriate supervision; never request a home address.

The current create-lobby form accepts venue-centre coordinates manually. Validate that these are approximate public-venue coordinates and never prompt for a home/private address.

## Work allocation

### Grok — DEV app and backend (separate branch)

1. Keep work on a new branch based on the latest agreed foundation commit; do not commit to `main` or overwrite Player app work.
2. Implement the missing `manhunt_api` Edge Function and server-side handlers for the six DEV actions listed above.
3. Add reviewed, ordered SQL migrations for any missing admin/audit fields and policies. Do not duplicate migration numbers or re-add columns already introduced.
4. Implement owner bootstrap outside the client, verified email checks, MFA enforcement, trusted-device registration/revocation and server-side authorization for every action.
5. Add append-only admin audit events for announcement publication, report decisions, moderation and game cancellation.
6. Add safe loading/error/empty states and confirm destructive actions.
7. Add automated tests for unauthorized access, expired sessions, non-owner accounts and each permitted admin action.
8. Report exact branch, commits, files changed, migrations added, tests run and any configuration the owner must perform. Do not claim a backend action works until tested against a non-production Supabase project.

### ChatGPT — Player/platform integration

1. Keep Player work separate from Grok's DEV branch.
2. Reconcile the mobile foundation with the website/mini-game work only after comparing commits and reviewing migration dependencies.
3. Review Player RPC/RLS contracts and ensure UI language and server behaviour both implement stationary team clue/checkpoint play, not pursuit.
4. Add end-to-end validation for account, lobby, realtime, reconnect, emergency stop and notification flows.
5. Run or configure Android cloud builds only after project IDs, public Supabase settings and signing/build configuration are verified. Never invent credentials.
6. Keep the website root deployment intact.

## Release gate

Do not distribute either APK as a production game/admin app until:
- A non-production Supabase project has all reviewed migrations applied in order.
- RLS and RPC authorization tests pass.
- DEV owner/MFA/device-trust/audit tests pass.
- Player safety, leave and emergency-stop flows pass.
- Website build, Player type-check and DEV type-check pass.
- Android APKs build successfully and are tested on real Android devices.
- No exact live player location is exposed.

## Branching and merge rules

- Keep DEV and Player changes on separate feature branches.
- Coordinate migration numbering before creating SQL files.
- Open pull requests against the agreed integration branch.
- Do not merge to `main` until the website/mobile deployment strategy is agreed and CI passes.
