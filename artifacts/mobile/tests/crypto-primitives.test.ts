import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decryptBackupBytes,
  deriveBackupKey,
  encryptBackupBytes,
  fromUtf8,
  toUtf8,
} from '../src/crypto-primitives.ts';

test('encrypted backup data round-trips with the same passphrase', async () => {
  const salt = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
  const nonce = Uint8Array.from({ length: 12 }, (_, index) => index + 21);
  const passphrase = 'correct horse battery staple';
  const original = JSON.stringify({ title: 'ملاحظاتي', items: ['one', 'two'] });
  const key = await deriveBackupKey(passphrase, salt);
  const encrypted = encryptBackupBytes(key, nonce, toUtf8(original));
  const decrypted = decryptBackupBytes(key, nonce, encrypted);

  assert.equal(fromUtf8(decrypted), original);
  assert.notDeepEqual([...encrypted], [...toUtf8(original)]);
});

test('encrypted backup rejects a different passphrase', async () => {
  const salt = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
  const nonce = Uint8Array.from({ length: 12 }, (_, index) => index + 21);
  const key = await deriveBackupKey('correct horse battery staple', salt);
  const encrypted = encryptBackupBytes(key, nonce, toUtf8('private data'));
  const wrongKey = await deriveBackupKey('not the same passphrase', salt);

  assert.throws(() => decryptBackupBytes(wrongKey, nonce, encrypted));
});

test('encrypted backup detects modified ciphertext', async () => {
  const salt = Uint8Array.from({ length: 16 }, (_, index) => index + 1);
  const nonce = Uint8Array.from({ length: 12 }, (_, index) => index + 21);
  const key = await deriveBackupKey('correct horse battery staple', salt);
  const encrypted = encryptBackupBytes(key, nonce, toUtf8('private data'));
  encrypted[0] ^= 1;

  assert.throws(() => decryptBackupBytes(key, nonce, encrypted));
});
