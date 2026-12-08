import { getRandomBytesAsync } from 'expo-crypto';
import { BackupEntry, Entry, SECTIONS } from './domain';
import {
  BACKUP_ITERATIONS,
  decryptBackupBytes,
  deriveBackupKey,
  encryptBackupBytes,
  fromHex,
  fromUtf8,
  toHex,
  toUtf8,
} from './crypto-primitives';

type BackupEnvelope = {
  format: 'ratib-halak-backup';
  version: 1;
  algorithm: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  nonce: string;
  ciphertext: string;
};

export async function createEncryptedBackup(entries: Entry[], passphrase: string, readSecret: (entry: Entry) => Promise<string | null>) {
  if (passphrase.trim().length < 12) {
    throw new Error('Use a backup passphrase with at least 12 characters.');
  }

  const contents: BackupEntry[] = await Promise.all(entries.map(async (entry) => {
    if (entry.sectionId !== 'passwords' || !entry.secretKey) return entry;
    return { ...entry, secretValue: (await readSecret(entry)) ?? '' };
  }));
  const salt = await getRandomBytesAsync(16);
  const nonce = await getRandomBytesAsync(12);
  const key = await deriveBackupKey(passphrase, salt);
  const payload = toUtf8(JSON.stringify({ app: 'Ratib Halak', version: 1, entries: contents }));
  const ciphertext = encryptBackupBytes(key, nonce, payload);
  const envelope: BackupEnvelope = {
    format: 'ratib-halak-backup',
    version: 1,
    algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iterations: BACKUP_ITERATIONS,
    salt: toHex(salt),
    nonce: toHex(nonce),
    ciphertext: toHex(ciphertext),
  };
  return JSON.stringify(envelope);
}

export async function readEncryptedBackup(serialized: string, passphrase: string): Promise<BackupEntry[]> {
  if (serialized.length > 20_000_000) throw new Error('The backup is larger than this app can restore.');
  let parsedEnvelope: unknown;
  try {
    parsedEnvelope = JSON.parse(serialized) as unknown;
  } catch {
    throw new Error('The backup file is not valid JSON.');
  }
  if (!parsedEnvelope || typeof parsedEnvelope !== 'object' || Array.isArray(parsedEnvelope)) {
    throw new Error('The backup file is not valid.');
  }
  const envelope = parsedEnvelope as Partial<BackupEnvelope>;
  if (
    envelope.format !== 'ratib-halak-backup' ||
    envelope.version !== 1 ||
    envelope.algorithm !== 'AES-256-GCM' ||
    envelope.kdf !== 'PBKDF2-SHA256' ||
    envelope.iterations !== BACKUP_ITERATIONS ||
    typeof envelope.salt !== 'string' ||
    !/^[\da-f]{32}$/i.test(envelope.salt) ||
    typeof envelope.nonce !== 'string' ||
    !/^[\da-f]{24}$/i.test(envelope.nonce) ||
    typeof envelope.ciphertext !== 'string' ||
    !/^(?:[\da-f]{2})+$/i.test(envelope.ciphertext)
  ) {
    throw new Error('This backup format is not supported.');
  }

  try {
    const key = await deriveBackupKey(passphrase, fromHex(envelope.salt));
    const plaintext = decryptBackupBytes(key, fromHex(envelope.nonce), fromHex(envelope.ciphertext));
    const payload = JSON.parse(fromUtf8(plaintext)) as { app?: string; entries?: unknown[] };
    if (payload.app !== 'Ratib Halak' || !Array.isArray(payload.entries)) {
      throw new Error('The backup contents are not valid.');
    }
    const knownSections = new Set<string>(SECTIONS.map((section) => section.id));
    return payload.entries.filter((value): value is BackupEntry => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
      const entry = value as Partial<BackupEntry>;
      return (
        typeof entry.id === 'string' &&
        typeof entry.title === 'string' &&
        typeof entry.sectionId === 'string' &&
        knownSections.has(entry.sectionId) &&
        typeof entry.detail === 'string' &&
        typeof entry.url === 'string' &&
        typeof entry.category === 'string' &&
        Number.isInteger(entry.importance) &&
        Number(entry.importance) >= 1 &&
        Number(entry.importance) <= 5 &&
        (entry.amount === null || (typeof entry.amount === 'number' && Number.isFinite(entry.amount))) &&
        typeof entry.dueDate === 'string' &&
        typeof entry.favorite === 'boolean' &&
        typeof entry.completed === 'boolean' &&
        typeof entry.attachmentUri === 'string' &&
        (entry.secretKey === null || typeof entry.secretKey === 'string') &&
        typeof entry.createdAt === 'string' &&
        typeof entry.updatedAt === 'string' &&
        (entry.secretValue === undefined || typeof entry.secretValue === 'string')
      );
    });
  } catch {
    throw new Error('The passphrase is incorrect or the backup has been changed.');
  }
}
