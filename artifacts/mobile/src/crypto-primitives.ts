import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';

export const BACKUP_ITERATIONS = 310_000;
export const BACKUP_AAD = utf8ToBytes('ratib-halak:encrypted-backup:v1');

export async function deriveBackupKey(passphrase: string, salt: Uint8Array) {
  return pbkdf2Async(sha256, passphrase, salt, {
    c: BACKUP_ITERATIONS,
    dkLen: 32,
    asyncTick: 8,
  });
}

export function encryptBackupBytes(key: Uint8Array, nonce: Uint8Array, plaintext: Uint8Array) {
  return gcm(key, nonce, BACKUP_AAD).encrypt(plaintext);
}

export function decryptBackupBytes(key: Uint8Array, nonce: Uint8Array, ciphertext: Uint8Array) {
  return gcm(key, nonce, BACKUP_AAD).decrypt(ciphertext);
}

export function toHex(bytes: Uint8Array) {
  return bytesToHex(bytes);
}

export function fromHex(value: string) {
  return hexToBytes(value);
}

export function toUtf8(value: string) {
  return utf8ToBytes(value);
}

export function fromUtf8(bytes: Uint8Array) {
  const encoded = Array.from(bytes, (byte) => `%${byte.toString(16).padStart(2, '0')}`).join('');
  return decodeURIComponent(encoded);
}
