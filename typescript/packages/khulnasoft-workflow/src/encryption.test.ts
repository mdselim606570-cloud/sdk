import { describe, expect, it } from 'vitest';

import {
  decodeKey,
  deriveRunKey,
  deriveRunKeyPair,
  deriveRunPublicKey,
  DecryptionError,
  encryptEnvelope,
  hkdfSha256,
  KEY_LENGTH,
  NONCE_LENGTH,
  openEnvelope,
  openSealedEnvelope,
  sealEnvelope,
} from './encryption.js';
import { PayloadEncoder, hydratePayload, isEncrypted } from './serialization.js';

const enc = new TextEncoder();
const key = new Uint8Array(32).map((_, i) => i);

describe('envelopes', () => {
  it('encryptEnvelope/openEnvelope round-trips and rejects wrong keys', () => {
    const plain = enc.encode('secret payload');
    const sealed = encryptEnvelope(key, plain);
    expect(sealed.subarray(0, NONCE_LENGTH)).not.toEqual(plain);
    expect(openEnvelope(key, sealed)).toEqual(plain);
    const wrong = new Uint8Array(32).fill(9);
    expect(() => openEnvelope(wrong, sealed)).toThrow(DecryptionError);
    expect(() => openEnvelope(key, sealed.subarray(0, 10))).toThrow(
      DecryptionError,
    );
  });
});

describe('run keys', () => {
  it('derives deterministic run keys and keypairs', () => {
    const deployment = new Uint8Array(32).map((_, i) => 255 - i);
    const k1 = deriveRunKey(deployment, 'proj', 'wrun_1');
    const k2 = deriveRunKey(deployment, 'proj', 'wrun_1');
    expect(k1).toEqual(k2);
    expect(k1).toHaveLength(KEY_LENGTH);
    expect(deriveRunKey(deployment, 'proj', 'wrun_2')).not.toEqual(k1);
    expect(() => deriveRunKey(new Uint8Array(10), 'p', 'r')).toThrow(RangeError);
    expect(() => deriveRunKey(deployment, '', 'r')).toThrow(RangeError);

    const pair = deriveRunKeyPair(k1);
    expect(pair.publicKey).toHaveLength(32);
    expect(deriveRunKeyPair(k1).scalar).toEqual(pair.scalar);
    expect(deriveRunPublicKey(k1)).toBe(
      Buffer.from(pair.publicKey).toString('base64'),
    );
  });

  it('hkdfSha256 matches RFC 5869 test vector', () => {
    // RFC 5869 Test Case 1 (SHA-256)
    const ikm = new Uint8Array(22).fill(0x0b);
    const salt = new Uint8Array(13).map((_, i) => i + 1);
    const info = Uint8Array.from(
      'f0f1f2f3f4f5f6f7f8f9'.match(/../g)!.map((b) => parseInt(b, 16)),
    );
    const okm = hkdfSha256({ ikm, salt, info, length: 42 });
    expect(Buffer.from(okm).toString('hex')).toBe(
      'ccb56531a0abce9763ef36a07e6f32653943db518a6dd8b8809093226dc34c25446ddf1f7732953d774c',
    );
  });
});

describe('sealed envelopes', () => {
  it('seal/open round-trip bound to the recipient keypair', () => {
    const runKey = deriveRunKey(key, 'proj', 'wrun_sealed');
    const { publicKey } = deriveRunKeyPair(runKey);
    const plain = enc.encode('sealed secret');
    const sealed = sealEnvelope(publicKey, plain);
    expect(sealed.subarray(0, 32)).not.toEqual(publicKey);
    expect(openSealedEnvelope(runKey, sealed)).toEqual(plain);
    // a different run cannot open it
    const other = deriveRunKey(key, 'proj', 'wrun_other');
    expect(() => openSealedEnvelope(other, sealed)).toThrow(DecryptionError);
  });
});

describe('decodeKey', () => {
  it('accepts base64 and base64url 32-byte keys', () => {
    const b64 = Buffer.from(key).toString('base64');
    expect(decodeKey(b64, 'k')).toEqual(key);
    const url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(decodeKey(url, 'k')).toEqual(key);
    expect(() => decodeKey('!!!', 'k')).toThrow(RangeError);
    expect(() => decodeKey(Buffer.from('short').toString('base64'), 'k')).toThrow(
      RangeError,
    );
  });
});

describe('encrypted payloads through the codec', () => {
  it('encr round-trips with the run key and rejects without it', () => {
    const enc2 = new PayloadEncoder({ encryptionKey: key });
    const payload = enc2.encode({ secret: 1 });
    expect(isEncrypted(payload)).toBe(true);
    expect(() => hydratePayload(payload)).toThrow(/encrypted/);
    expect(hydratePayload(payload, 'p', key)).toEqual({ secret: 1 });
  });

  it('encp round-trips sealed to the run public key', () => {
    const runKey = deriveRunKey(key, 'proj', 'wrun_x');
    const { publicKey } = deriveRunKeyPair(runKey);
    const enc2 = new PayloadEncoder({ recipientPublicKey: publicKey });
    const payload = enc2.encode('sealed value');
    expect(isEncrypted(payload)).toBe(true);
    expect(() => hydratePayload(payload, 'p', key)).toThrow(/Cannot decrypt/);
    expect(hydratePayload(payload, 'p', runKey)).toBe('sealed value');
    expect(() =>
      new PayloadEncoder({ encryptionKey: key, recipientPublicKey: publicKey }),
    ).toThrow(/cannot both encrypt and seal/);
  });
});
