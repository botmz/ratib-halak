# رتب حالك — Ratib Halak

Ratib Halak is an Arabic-first, offline personal organizer. The mobile app keeps its core records on the device, supports Arabic and English, and provides encrypted backups.

## Mobile app

The Expo app is in [`artifacts/mobile`](artifacts/mobile). It includes local SQLite collections, a password vault backed by the device secure store, biometric app lock, encrypted backup and restore, link QR codes, and light/dark/system themes.

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/mobile run typecheck
pnpm --filter @workspace/mobile run lint
pnpm --filter @workspace/mobile run test
```

Run `pnpm --filter @workspace/mobile exec expo start` and scan the QR code with Expo Go to preview it on a device. Replit also provides a configured Expo workflow. See [`artifacts/mobile/README.md`](artifacts/mobile/README.md) for data and security notes.

## Build status

GitHub Actions runs type checking, linting, tests, and an Android JavaScript bundle export. This is not a signed Android package build: an APK/AAB build, Android emulator run, and Play Store release were not performed here.

The attached product brief mentioned Next.js and Capacitor, while the selected output was an Expo mobile app. This repository follows the selected Expo output and does not contain a Next.js or Capacitor project.
