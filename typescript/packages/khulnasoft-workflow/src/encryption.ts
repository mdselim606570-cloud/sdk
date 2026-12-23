import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

import { x25519 } from '@noble/curves/ed25519.js';

export const KEY_LENGTH = 32;
/** AES-256, and an X25519 scalar or public key. */
export const NONCE_LENGTH = 12;
export const TAG_LENGTH = 16;

const SCALAR_INFO = new TextEncoder().encode('workflow/encp/x25519/v1');
const CONTENT_KEY_INFO = new TextEncoder().encode('workflow/encp/aes256gcm/v1');
const ZERO_SALT = new Uint8Array(32);

export class DecryptionError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'DecryptionError';
  }
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Open `sealed` — ciphertext then its 16-byte tag. Throws on failure. */
function aesGcmDecrypt(key: Uint8Array, nonce: Uint8Array, sealed: Uint8Array): Uint8Array {
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, nonce, {
      authTagLength: TAG_LENGTH,
    });
    decipher.setAuthTag(sealed.subarray(sealed.length - TAG_LENGTH));
    return new Uint8Array(
      Buffer.concat([
        decipher.update(sealed.subarray(0, sealed.length - TAG_LENGTH)),
        decipher.final(),
      ]),
    );
  } catch (error) {
    throw new DecryptionError(
      `authentication failed: the payload was modified, or the run key is wrong`,
      { cause: error },
    );
  }
}

/** Seal `plaintext` with AES-256-GCM, returning `nonce + ciphertext + tag`. */
export function encryptEnvelope(key: Uint8Array, plaintext: Uint8Array): Uint8Array {
  if (key.length !== KEY_LENGTH) {
    throw new RangeError(`A run key is ${KEY_LENGTH} bytes, got ${key.length}`);
  }
  const nonce = new Uint8Array(randomBytes(NONCE_LENGTH));
  const cipher = createCipheriv('aes-256-gcm', key, nonce, {
    authTagLength: TAG_LENGTH,
  });
  const ciphertext = Buffer.concat([
    cipher.update(plaintext),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return concat([nonce, new Uint8Array(ciphertext)]);
}

export interface RunKeyPair {
  /** The private scalar. Secret. */
  scalar: Uint8Array;
  /** The public key a sealing writer needs. Published on the run entity. */
  publicKey: Uint8Array;
}

/** HKDF-SHA256 (RFC 5869): extract `ikm` under `salt`, expand over `info`. */
export function hkdfSha256(options: {
  ikm: Uint8Array;
  salt: Uint8Array;
  info: Uint8Array;
  length: number;
}): Uint8Array {
  return new Uint8Array(
    hkdfSync(
      'sha256',
      options.ikm,
      options.salt,
      options.info,
      options.length,
    ),
  );
}

/**
 * The AES-256 key for one run, from the deployment's 32-byte secret.
 * `info` is `${projectId}|${runId}`.
 */
export function deriveRunKey(
  deploymentKey: Uint8Array,
  projectId: string,
  runId: string,
): Uint8Array {
  if (deploymentKey.length !== KEY_LENGTH) {
    throw new RangeError(
      `A deployment key is ${KEY_LENGTH} bytes, got ${deploymentKey.length}`,
    );
  }
  if (projectId === '') {
    throw new RangeError('Cannot derive a run key without a project id');
  }
  return hkdfSha256({
    ikm: deploymentKey,
    salt: ZERO_SALT,
    info: new TextEncoder().encode(`${projectId}|${runId}`),
    length: KEY_LENGTH,
  });
}

/**
 * The X25519 keypair a run opens its sealed payloads with, derived from the
 * same 32 bytes `deriveRunKey` produces.
 */
export function deriveRunKeyPair(runKey: Uint8Array): RunKeyPair {
  if (runKey.length !== KEY_LENGTH) {
    throw new RangeError(`A run key is ${KEY_LENGTH} bytes, got ${runKey.length}`);
  }
  const scalar = hkdfSha256({
    ikm: runKey,
    salt: ZERO_SALT,
    info: SCALAR_INFO,
    length: KEY_LENGTH,
  });
  return { scalar, publicKey: x25519.getPublicKey(scalar) };
}

/** Derive the Base64-encoded public key published for a run. */
export function deriveRunPublicKey(runKey: Uint8Array): string {
  return Buffer.from(deriveRunKeyPair(runKey).publicKey).toString('base64');
}

function x25519Exchange(
  scalar: Uint8Array,
  peerPublicKey: Uint8Array,
): Uint8Array | null {
  try {
    return x25519.getSharedSecret(scalar, peerPublicKey);
  } catch {
    return null;
  }
}

/**
 * Open the nonce-prefixed AES-GCM envelope an `encr` payload carries.
 * `payload` is everything after the 4-byte format prefix.
 */
export function openEnvelope(key: Uint8Array, payload: Uint8Array): Uint8Array {
  if (key.length !== KEY_LENGTH) {
    throw new RangeError(`A run key is ${KEY_LENGTH} bytes, got ${key.length}`);
  }
  if (payload.length < NONCE_LENGTH + TAG_LENGTH) {
    throw new DecryptionError(
      `An encrypted payload is at least ${NONCE_LENGTH + TAG_LENGTH} bytes, got ${payload.length}`,
    );
  }
  return aesGcmDecrypt(
    key,
    payload.subarray(0, NONCE_LENGTH),
    payload.subarray(NONCE_LENGTH),
  );
}

/**
 * Open the X25519 sealed box an `encp` payload carries. `payload` is
 * everything after the 4-byte format prefix: ephemeral public key, then the
 * AES-GCM envelope `openEnvelope` reads.
 */
export function openSealedEnvelope(
  runKey: Uint8Array,
  payload: Uint8Array,
): Uint8Array {
  const minimum = KEY_LENGTH + NONCE_LENGTH + TAG_LENGTH;
  if (payload.length < minimum) {
    throw new DecryptionError(
      `A sealed payload is at least ${minimum} bytes, got ${payload.length}`,
    );
  }
  const ephemeralPublicKey = payload.subarray(0, KEY_LENGTH);
  const envelope = payload.subarray(KEY_LENGTH);
  const { scalar, publicKey } = deriveRunKeyPair(runKey);
  const shared = x25519Exchange(scalar, ephemeralPublicKey);
  if (shared === null) {
    throw new DecryptionError(
      `the sealed payload's ephemeral public key is not a valid curve point`,
    );
  }
  const contentKey = hkdfSha256({
    ikm: shared,
    salt: ZERO_SALT,
    info: concat([CONTENT_KEY_INFO, ephemeralPublicKey, publicKey]),
    length: KEY_LENGTH,
  });
  return openEnvelope(contentKey, envelope);
}

/**
 * Seal `plaintext` to a run's raw X25519 public key. Returns the ephemeral
 * public key followed by a nonce-prefixed AES-GCM envelope (no `encp` prefix).
 */
export function sealEnvelope(
  recipientPublicKey: Uint8Array,
  plaintext: Uint8Array,
): Uint8Array {
  if (recipientPublicKey.length !== KEY_LENGTH) {
    throw new RangeError(
      `A run public key is ${KEY_LENGTH} bytes, got ${recipientPublicKey.length}`,
    );
  }
  const ephemeralScalar = new Uint8Array(randomBytes(KEY_LENGTH));
  const ephemeralPublicKey = x25519.getPublicKey(ephemeralScalar);
  const shared = x25519Exchange(ephemeralScalar, recipientPublicKey);
  if (shared === null) {
    throw new RangeError('The run public key is not a valid curve point');
  }
  const contentKey = hkdfSha256({
    ikm: shared,
    salt: ZERO_SALT,
    info: concat([CONTENT_KEY_INFO, ephemeralPublicKey, recipientPublicKey]),
    length: KEY_LENGTH,
  });
  return concat([ephemeralPublicKey, encryptEnvelope(contentKey, plaintext)]);
}

/** Decode a base64 32-byte key (standard or base64url). */
export function decodeKey(encoded: string, what: string): Uint8Array {
  const normalized = encoded.trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new RangeError(`${what} is not valid base64`);
  }
  const key = Buffer.from(normalized, 'base64');
  if (key.length !== KEY_LENGTH) {
    throw new RangeError(
      `${what} decodes to ${key.length} bytes, expected ${KEY_LENGTH}`,
    );
  }
  return new Uint8Array(key);
}
