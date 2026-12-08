# رتب حالك — Ratib Halak

An Arabic-first, offline personal organizer built as a native Expo app. The selected deliverable is Expo, so the implementation uses React Native rather than the Next.js + Capacitor stack mentioned in the attached brief.

## Features

- Arabic and English interface with RTL-aware alignment, plus light, dark, and system appearance.
- Local SQLite collections for photos, documents, links, notes, subscriptions, bank accounts, donations, AI tools, passwords, tasks, reminders, notifications, categories, profile details, and activity records.
- Create, edit, search, favorite, complete, and delete flows across the collections.
- Link open, copy, and QR actions.
- Password values stored separately with Expo SecureStore and device authentication; app lock uses local authentication.
- Encrypted backup and merge-style restore using PBKDF2-HMAC-SHA-256 and AES-256-GCM. Backups require a passphrase of at least 12 characters.
- ChatGPT opens the official external service. The app does not claim to provide a free AI API.
- Photo and document selection, with attachment references saved in the local database.

## Run and check

Run `pnpm --filter @workspace/mobile exec expo start` or use the configured Replit Expo workflow. Scan the QR code with Expo Go to test on a device.

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/mobile run typecheck
pnpm --filter @workspace/mobile run lint
pnpm --filter @workspace/mobile run test
```

The GitHub Actions workflow runs these checks and exports the Android JavaScript bundle. It does not produce a signed APK or AAB. Replit's Expo publishing flow currently targets iOS; Android Gradle packaging, emulator verification, and Play Store publishing were not run here.

## Data and security notes

- User records remain in the device's SQLite database; no app backend or cloud sync is configured.
- Password values are written to the platform secure store with device authentication enabled. Do not use the web preview to store passwords.
- Encrypted backups include password entries. Keep the passphrase somewhere safe; the app cannot recover it.
- Photo and document records currently retain the picker URI. The picker URI is not a promise of encrypted or permanent private-file storage.
- The first build does not configure push notifications or cloud synchronization.

## Project layout

- `app/` — Expo Router entry point
- `components/` — entry form and reusable UI
- `src/storage.ts` — SQLite schema, migrations, records, settings, and secure password values
- `src/backup.ts` and `src/crypto-primitives.ts` — encrypted backup format
- `src/domain.ts` and `src/i18n.ts` — section catalog, types, and translations
- `tests/` — crypto integrity and section/search tests

## GitHub and Android builds

The repository includes a checks workflow for type checking, linting, unit tests, and Android JavaScript export. It does not include signing credentials. A release APK/AAB workflow and signed Android build require a separate Android build pipeline; no signing keys or secrets belong in this repository.
