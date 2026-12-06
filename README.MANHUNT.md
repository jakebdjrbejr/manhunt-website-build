# MANHUNT

## Repository layout

- `app/`, `components/`, `lib/`: existing Next.js public website (kept at root to preserve current Vercel deployment settings).
- `apps/main-app/`: Expo React Native player application.
- `apps/dev-app/`: separate Expo React Native private development application shell.
- `packages/shared/`: shared TypeScript domain types and brand tokens.
- `supabase/migrations/`: existing database migrations. New migrations must be reviewed before applying.
- `docs/`: build status and implementation notes.

## Requirements

- Node.js compatible with the current Next.js and Expo SDK versions.
- pnpm 10 or later.
- Expo account for EAS cloud builds (free allowances/quotas can change).
- Supabase project for authentication and database (free plan has quotas and may pause inactive projects).

## Install

```bash
pnpm install
```

## Website (existing root app)

```bash
pnpm dev
pnpm build
```

Vercel should continue using the repository root as its project Root Directory. Do not move `app/` into `apps/website` until Vercel settings and deployment have been deliberately migrated.

## Player Android app

```bash
cd apps/main-app
cp .env.example .env
# Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
pnpm install
pnpm start
```

For a cloud Android build, configure the same public Supabase values in EAS environment variables, then run `eas build --platform android --profile preview`.

## DEV Android app

The DEV app is a placeholder shell, not an operational admin client. Do not distribute it as an admin tool. Before enabling it, implement server-side owner bootstrap, verified email checks, MFA, trusted-device registration and revocation, audit logs, and authorization checks on every privileged endpoint. Keep provider keys and service-role secrets server-side only.

## Secrets

Never commit `.env` files, Supabase service-role keys, AI provider keys, or private credentials. The anon/publishable key is intended for client use only with correctly configured RLS.

## Current status

See `docs/BUILD_STATUS.md`. This is a staged foundation, not a complete multiplayer release. No live game functionality or Android build has been claimed as tested.
