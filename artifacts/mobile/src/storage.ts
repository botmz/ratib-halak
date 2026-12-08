import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { BackupEntry, Entry, EntryDraft, SECTIONS, SectionId, makeId } from './domain';
import { SCHEMA_STATEMENTS } from './schema';

type EntryRow = Omit<Entry, 'favorite' | 'completed'> & {
  favorite: number;
  completed: number;
};

const TABLE_BY_SECTION = Object.fromEntries(
  SECTIONS.map((section) => [section.id, section.table]),
) as Record<SectionId, string>;

const databasePromise = SQLite.openDatabaseAsync('ratib-halak.db');

export async function initializeStorage() {
  const db = await databasePromise;
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await db.withTransactionAsync(async () => {
    for (const statement of SCHEMA_STATEMENTS) await db.execAsync(statement);
    await db.runAsync(
      'INSERT OR IGNORE INTO "DatabaseMigrations" (version, appliedAt) VALUES (1, ?);',
      new Date().toISOString(),
    );
  });
}

function toEntry(sectionId: SectionId, row: EntryRow): Entry {
  return { ...row, sectionId, favorite: row.favorite === 1, completed: row.completed === 1 };
}

async function getRows(sectionId: SectionId) {
  const db = await databasePromise;
  const table = TABLE_BY_SECTION[sectionId];
  return db.getAllAsync<EntryRow>(`SELECT * FROM "${table}" ORDER BY favorite DESC, updatedAt DESC;`);
}

export async function listEntries(sectionId?: SectionId): Promise<Entry[]> {
  const sectionIds = sectionId ? [sectionId] : SECTIONS.map((section) => section.id);
  const grouped = await Promise.all(sectionIds.map(async (id) =>
    (await getRows(id)).map((row) => toEntry(id, row)),
  ));
  return grouped.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getEntry(sectionId: SectionId, id: string): Promise<Entry | null> {
  const db = await databasePromise;
  const table = TABLE_BY_SECTION[sectionId];
  const row = await db.getFirstAsync<EntryRow>(`SELECT * FROM "${table}" WHERE id = ?;`, id);
  return row ? toEntry(sectionId, row) : null;
}

export async function saveEntry(sectionId: SectionId, draft: EntryDraft, id?: string): Promise<Entry> {
  const db = await databasePromise;
  const table = TABLE_BY_SECTION[sectionId];
  const entryId = id ?? makeId();
  const previous = id ? await getEntry(sectionId, id) : null;
  let secretKey = previous?.secretKey ?? null;

  if (sectionId === 'passwords' && draft.secret?.trim()) {
    if (Platform.OS === 'web') {
      throw new Error('Password storage is available only in the native mobile app.');
    }
    secretKey = `vault_${entryId}`;
    await SecureStore.setItemAsync(secretKey, draft.secret, {
      requireAuthentication: true,
      authenticationPrompt: 'Unlock your password vault',
    });
  }

  const now = new Date().toISOString();
  const createdAt = previous?.createdAt ?? now;
  await db.runAsync(
    `INSERT INTO "${table}" (id, title, detail, url, category, importance, amount, dueDate, favorite, completed, attachmentUri, secretKey, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       detail = excluded.detail,
       url = excluded.url,
       category = excluded.category,
       importance = excluded.importance,
       amount = excluded.amount,
       dueDate = excluded.dueDate,
       favorite = excluded.favorite,
       completed = excluded.completed,
       attachmentUri = excluded.attachmentUri,
       secretKey = excluded.secretKey,
       updatedAt = excluded.updatedAt;`,
    entryId,
    draft.title.trim(),
    draft.detail,
    draft.url.trim(),
    draft.category.trim(),
    draft.importance,
    draft.amount,
    draft.dueDate.trim(),
    draft.favorite ? 1 : 0,
    draft.completed ? 1 : 0,
    draft.attachmentUri,
    secretKey,
    createdAt,
    now,
  );

  if (previous) return (await getEntry(sectionId, entryId)) as Entry;
  return {
    id: entryId,
    sectionId,
    title: draft.title.trim(),
    detail: draft.detail,
    url: draft.url.trim(),
    category: draft.category.trim(),
    importance: draft.importance,
    amount: draft.amount,
    dueDate: draft.dueDate.trim(),
    favorite: draft.favorite,
    completed: draft.completed,
    attachmentUri: draft.attachmentUri,
    secretKey,
    createdAt,
    updatedAt: now,
  };
}

export async function removeEntry(sectionId: SectionId, id: string) {
  const entry = await getEntry(sectionId, id);
  const db = await databasePromise;
  await db.runAsync(`DELETE FROM "${TABLE_BY_SECTION[sectionId]}" WHERE id = ?;`, id);
  if (entry?.secretKey && Platform.OS !== 'web') {
    await SecureStore.deleteItemAsync(entry.secretKey);
  }
}

export async function readPassword(entry: Entry) {
  if (!entry.secretKey || Platform.OS === 'web') return null;
  return SecureStore.getItemAsync(entry.secretKey, {
    requireAuthentication: true,
    authenticationPrompt: 'Unlock your password vault',
  });
}

export async function readSetting(key: string) {
  const db = await databasePromise;
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM "Settings" WHERE key = ?;', key);
  return row?.value ?? null;
}

export async function writeSetting(key: string, value: string) {
  const db = await databasePromise;
  await db.runAsync(
    'INSERT INTO "Settings" (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
    key,
    value,
  );
}

export async function restoreEntries(entries: BackupEntry[]) {
  const db = await databasePromise;
  const stagedSecrets: string[] = [];
  try {
    for (const entry of entries) {
      if (entry.sectionId !== 'passwords' || !entry.secretValue || Platform.OS === 'web') continue;
      const existing = await getEntry(entry.sectionId, entry.id);
      if (existing) continue;
      const key = `vault_${entry.id}`;
      await SecureStore.setItemAsync(key, entry.secretValue, {
        requireAuthentication: true,
        authenticationPrompt: 'Unlock your password vault',
      });
      stagedSecrets.push(key);
    }

    await db.withTransactionAsync(async () => {
      for (const entry of entries) {
        const table = TABLE_BY_SECTION[entry.sectionId];
        await db.runAsync(
          `INSERT OR IGNORE INTO "${table}" (id, title, detail, url, category, importance, amount, dueDate, favorite, completed, attachmentUri, secretKey, createdAt, updatedAt)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          entry.id,
          entry.title,
          entry.detail,
          entry.url,
          entry.category,
          entry.importance,
          entry.amount,
          entry.dueDate,
          entry.favorite ? 1 : 0,
          entry.completed ? 1 : 0,
          entry.attachmentUri,
          entry.sectionId === 'passwords' ? `vault_${entry.id}` : null,
          entry.createdAt,
          entry.updatedAt,
        );
      }
    });
  } catch (error) {
    if (Platform.OS !== 'web') {
      await Promise.all(stagedSecrets.map((key) => SecureStore.deleteItemAsync(key)));
    }
    throw error;
  }
}
