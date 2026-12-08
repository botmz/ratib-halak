import { BackupEntry, Entry, EntryDraft, SectionId, makeId } from './domain';

const RECORDS_KEY = 'ratib-halak:web-records';
const SETTING_PREFIX = 'ratib-halak:web-setting:';

function getRecords(): Entry[] {
  if (typeof localStorage === 'undefined') return [];
  const raw = localStorage.getItem(RECORDS_KEY);
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error('Local preview data is invalid; it was not overwritten.');
  return value as Entry[];
}

function saveRecords(records: Entry[]) {
  if (typeof localStorage === 'undefined') throw new Error('Browser storage is unavailable.');
  localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export async function initializeStorage() {
  if (typeof localStorage === 'undefined') throw new Error('Browser storage is unavailable.');
}

export async function listEntries(sectionId?: SectionId): Promise<Entry[]> {
  return getRecords()
    .filter((entry) => !sectionId || entry.sectionId === sectionId)
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt));
}

export async function getEntry(sectionId: SectionId, id: string): Promise<Entry | null> {
  return getRecords().find((entry) => entry.sectionId === sectionId && entry.id === id) ?? null;
}

export async function saveEntry(sectionId: SectionId, draft: EntryDraft, id?: string): Promise<Entry> {
  if (sectionId === 'passwords') {
    throw new Error('Password storage is available only in the native mobile app.');
  }
  const records = getRecords();
  const previous = id ? records.find((entry) => entry.sectionId === sectionId && entry.id === id) : undefined;
  const now = new Date().toISOString();
  void draft.secret;
  const entry: Entry = {
    id: id ?? makeId(),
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
    secretKey: null,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
  saveRecords(previous
    ? records.map((record) => (record.id === entry.id && record.sectionId === sectionId ? entry : record))
    : [...records, entry]);
  return entry;
}

export async function removeEntry(sectionId: SectionId, id: string) {
  saveRecords(getRecords().filter((entry) => entry.sectionId !== sectionId || entry.id !== id));
}

export async function readPassword(entry: Entry) {
  void entry;
  return null;
}

export async function readSetting(key: string) {
  return typeof localStorage === 'undefined' ? null : localStorage.getItem(`${SETTING_PREFIX}${key}`);
}

export async function writeSetting(key: string, value: string) {
  if (typeof localStorage === 'undefined') throw new Error('Browser storage is unavailable.');
  localStorage.setItem(`${SETTING_PREFIX}${key}`, value);
}

export async function restoreEntries(entries: BackupEntry[]) {
  if (entries.some((entry) => entry.sectionId === 'passwords')) {
    throw new Error('Restore this backup in the native mobile app to keep password entries in secure storage.');
  }
  const records = getRecords();
  const existingIds = new Set(records.map((entry) => `${entry.sectionId}:${entry.id}`));
  const additions = entries
    .filter((entry) => !existingIds.has(`${entry.sectionId}:${entry.id}`))
    .map((backup): Entry => {
      const entry = { ...backup };
      delete entry.secretValue;
      return { ...entry, secretKey: null };
    });
  saveRecords([...records, ...additions]);
}
