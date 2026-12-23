import { describe, expect, it } from 'vitest';

import { deriveRunKeyPair, deriveRunKey } from './encryption.js';
import { hydratePayload, isEncrypted } from './serialization.js';
import { payloadEncoderForRun } from './world-models.js';

const key = new Uint8Array(32).map((_, i) => i);

describe('payloadEncoderForRun', () => {
  it('enables compression only for spec >= 5', () => {
    const enc5 = payloadEncoderForRun({ specVersion: 5, executionContext: {} });
    const enc4 = payloadEncoderForRun({ specVersion: 4, executionContext: {} });
    const big = 'z'.repeat(5000);
    const p5 = enc5.encode(big);
    const p4 = enc4.encode(big);
    const tag5 = new TextDecoder().decode(p5.subarray(0, 4));
    const tag4 = new TextDecoder().decode(p4.subarray(0, 4));
    expect(tag4).toBe('devl');
    expect(['devl', 'gzip', 'zstd']).toContain(tag5);
    expect(hydratePayload(p5)).toBe(big);
    expect(hydratePayload(p4)).toBe(big);
  });

  it('gates encryption and compression on target core version', () => {
    const runKey = deriveRunKey(key, 'p', 'wrun_t');
    const { publicKey } = deriveRunKeyPair(runKey);
    const run = {
      specVersion: 7,
      executionContext: { workflowCoreVersion: 'v4.2.0' },
    };
    const enc = payloadEncoderForRun(run, {
      recipientPublicKey: publicKey,
      checkTargetCoreVersion: true,
    });
    const payload = enc.encode('sealed');
    expect(isEncrypted(payload)).toBe(true);
    expect(hydratePayload(payload, 'p', runKey)).toBe('sealed');

    // an old core version disables symmetric encryption and compression;
    // sealing to a recipient public key is not gated (Python parity)
    const oldRun = {
      specVersion: 7,
      executionContext: { workflowCoreVersion: '4.0.0' },
    };
    const oldEnc = payloadEncoderForRun(oldRun, {
      encryptionKey: key,
      checkTargetCoreVersion: true,
    });
    const plain = oldEnc.encode('x');
    expect(isEncrypted(plain)).toBe(false);
    expect(hydratePayload(plain)).toBe('x');

    const sealedOld = payloadEncoderForRun(oldRun, {
      recipientPublicKey: publicKey,
      checkTargetCoreVersion: true,
    }).encode('still sealed');
    expect(isEncrypted(sealedOld)).toBe(true);
    expect(hydratePayload(sealedOld, 'p', runKey)).toBe('still sealed');
  });

  it('rejects encrypt+seal together', () => {
    expect(() =>
      payloadEncoderForRun(
        { specVersion: 1 },
        { encryptionKey: key, recipientPublicKey: new Uint8Array(32) },
      ),
    ).toThrow(/cannot both encrypt and seal/);
  });
});
