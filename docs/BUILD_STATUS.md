# MANHUNT build status

## Foundation branch

This branch adds Expo project shells for the player app and private DEV app, shared TypeScript domain types, environment templates, EAS build profiles and workspace configuration. The existing Next.js website remains at the repository root to avoid breaking its current Vercel root-directory configuration.

## Not yet implemented or verified

- No Android build or device test has been run.
- Supabase auth credentials have not been configured in either app.
- The mobile app currently has an authentication UI only; it does not yet implement lobby creation/joining, team assignment, game state, chat, catch reporting, friends, achievements or notifications.
- DEV currently shows a locked placeholder only. Server-side owner bootstrap, MFA enforcement, device trust, allowlist management, audit logging and privileged API routes are not implemented.
- The current database schema must be reviewed and extended with migrations before mobile gameplay can safely use it. Do not apply unreviewed migrations to production.
- Website features remain whatever is present in the existing root Next.js application; this branch has not audited every route or run a production build.

## Safety constraints

Keep exact player locations private. Do not add live player tracking. Games must use agreed public areas, explicit boundaries, supervision where appropriate, no road/private-property play, no physical contact, and a visible stop/leave flow before any public gameplay release.

## Next validation steps

1. Install dependencies with pnpm from the repository root.
2. Run the existing website build and check its current Supabase integration.
3. Configure the public Supabase URL and anon key in local/EAS environment settings (never commit `.env` files).
4. Run Expo type checks and Android preview builds for both apps.
5. Design and test the server-side game RPCs and RLS policies against the live schema using a non-production project first.
