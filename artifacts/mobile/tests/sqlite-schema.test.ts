import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { SECTIONS } from '../src/domain.ts';
import { SCHEMA_STATEMENTS } from '../src/schema.ts';

test('SQLite migration creates every organizer collection and its indexes', () => {
  const database = new DatabaseSync(':memory:');
  try {
    for (const statement of SCHEMA_STATEMENTS) database.exec(statement);

    const tables = new Set(
      database.prepare("SELECT name FROM sqlite_master WHERE type = 'table';")
        .all()
        .map((row) => String(row.name)),
    );
    for (const { table } of SECTIONS) assert.ok(tables.has(table), `missing SQLite table ${table}`);
    assert.ok(tables.has('Settings'));
    assert.ok(tables.has('DatabaseMigrations'));

    const indexes = new Set(
      database.prepare("SELECT name FROM sqlite_master WHERE type = 'index';")
        .all()
        .map((row) => String(row.name)),
    );
    assert.ok(indexes.has('idx_Websites_title'));
    assert.ok(indexes.has('idx_Websites_category'));
  } finally {
    database.close();
  }
});

test('SQLite accepts record CRUD and enforces importance limits', () => {
  const database = new DatabaseSync(':memory:');
  try {
    for (const statement of SCHEMA_STATEMENTS) database.exec(statement);
    const now = new Date().toISOString();
    const insert = database.prepare(
      'INSERT INTO "Websites" (id, title, importance, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?);',
    );
    insert.run('link-1', 'My reference', 4, now, now);
    const saved = database.prepare('SELECT title, importance FROM "Websites" WHERE id = ?;').get('link-1');
    assert.equal(saved?.title, 'My reference');
    assert.equal(saved?.importance, 4);
    assert.throws(() => insert.run('link-2', 'Invalid importance', 6, now, now));
    database.prepare('UPDATE "Websites" SET title = ? WHERE id = ?;').run('Updated reference', 'link-1');
    assert.equal(database.prepare('SELECT title FROM "Websites" WHERE id = ?;').get('link-1')?.title, 'Updated reference');
    database.prepare('DELETE FROM "Websites" WHERE id = ?;').run('link-1');
    assert.equal(database.prepare('SELECT id FROM "Websites" WHERE id = ?;').get('link-1'), undefined);
  } finally {
    database.close();
  }
});
