# Contributing

1. Use pnpm from the workspace root.
2. Keep local data offline-first. Do not add a server dependency for core CRUD.
3. Do not write password values to SQLite, logs, analytics, or backups without encryption.
4. Add Arabic and English labels for user-visible features.
5. Run `pnpm --filter @workspace/mobile run typecheck`, `lint`, and `test` before submitting changes.
6. Do not commit `.env` files, signing keys, keystores, or generated build output.
