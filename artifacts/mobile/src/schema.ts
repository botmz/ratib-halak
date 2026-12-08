import { SECTIONS } from './domain.ts';

const entryColumns = `
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  importance INTEGER NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  amount REAL,
  dueDate TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  attachmentUri TEXT NOT NULL DEFAULT '',
  secretKey TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
`;

export const SCHEMA_STATEMENTS = [
  ...SECTIONS.flatMap(({ table }) => [
    `CREATE TABLE IF NOT EXISTS "${table}" (${entryColumns});`,
    `CREATE INDEX IF NOT EXISTS "idx_${table}_title" ON "${table}" (title);`,
    `CREATE INDEX IF NOT EXISTS "idx_${table}_category" ON "${table}" (category);`,
  ]),
  `CREATE TABLE IF NOT EXISTS "Settings" (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS "DatabaseMigrations" (
    version INTEGER PRIMARY KEY NOT NULL,
    appliedAt TEXT NOT NULL
  );`,
];
