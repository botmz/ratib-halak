# رتب حالك — Ratib Halak

An Arabic-first offline personal organizer for keeping private links, notes, tasks, reminders, and other records together on a mobile device.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Mobile checks: `pnpm --filter @workspace/mobile run typecheck`, `lint`, and `test`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile app: Expo SDK 58, React Native, Expo Router
- Local data: SQLite with Expo SecureStore for password values
- Backup encryption: PBKDF2-HMAC-SHA-256 and AES-256-GCM
- Shared API scaffold: Express 5 (not used by the offline-first mobile app)
- Shared DB scaffold: PostgreSQL + Drizzle ORM (not used by the offline-first mobile app)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/mobile/app/` — mobile screens
- `artifacts/mobile/src/storage.ts` — local SQLite schema and persistence
- `artifacts/mobile/src/backup.ts` — encrypted export/import format
- `artifacts/mobile/src/domain.ts` — section catalog and record types
- `artifacts/mobile/src/i18n.ts` — Arabic and English labels
- `artifacts/mobile/tests/` — unit and SQLite integration checks

## Architecture decisions

- Core user data stays on-device; shared API and PostgreSQL scaffolds are not used by this app.
- Password values are stored separately from SQLite using platform secure storage and device authentication.
- Backup encryption uses AES-256-GCM with a passphrase-derived key; losing the passphrase means the backup cannot be restored.
- Expo was selected as the app output, so this project does not use the Next.js/Capacitor architecture from the attached prompt.

## Product

The app organizes personal records in searchable local sections and supports bilingual use, link actions, biometric locking, and encrypted backups.

## User preferences

No additional preferences recorded.

## Gotchas

- Password storage requires a supported native device; the web preview does not save passwords.
- Photo and document entries retain picker URIs; this is not encrypted private-file storage.
- Android bundle export does not create a signed APK/AAB or prove a Gradle build.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
