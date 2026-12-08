# MANHUNT Player Android APK

The player app has an EAS profile that requests an installable Android APK for internal distribution.

## Before building

1. Make sure the Supabase project is active and the app's public URL and publishable key are correct.
2. From the repository root, install dependencies with `pnpm install`.
3. Sign in to the Expo account that owns this app: `pnpm dlx eas-cli login`.
4. Configure EAS for the app if it has not already been linked: `cd apps/main-app && pnpm dlx eas-cli build:configure`.
5. Confirm the Expo project is linked in the app configuration and that the Android package is `com.manhunt.player`.

## Build the APK

From `apps/main-app` run:

```bash
pnpm dlx eas-cli build --platform android --profile production
```

EAS builds on Expo's cloud servers, so the computer does not need to stay switched on while the build runs. When it finishes, download the APK from the build page or the link printed by EAS.

## Install on Android

Transfer the downloaded `.apk` to the phone or open its EAS download link on the phone. Tap the APK and follow Android's install prompt. Android may ask to allow installs from the browser or file manager used to open it.

## Important status

An APK profile is configuration, not proof that a build has succeeded. A real EAS build still needs to run, and the app must be tested on an Android device before it should be treated as release-ready. Do not distribute a build that has not passed sign-in, lobby, safety-stop, and reconnect checks.
