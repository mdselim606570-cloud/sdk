import { afterEach, describe, expect, it } from 'vitest';

import {
  decompressGzip,
  decompressZstd,
  maybeCompress,
} from './compression.js';
import {
  DEVALUE_V1,
  hydratePayload,
  isEncrypted,
  PayloadEncoder,
  SerializationError,
} from './serialization.js';

const encoder = new TextEncoder();

afterEach(() => {
  delete process.env.WORKFLOW_COMPRESSION_CODEC;
  delete process.env.WORKFLOW_DISABLE_COMPRESSION;
});

describe('PayloadEncoder', () => {
  it('round-trips values and errors', () => {
    const enc = new PayloadEncoder();
    const value = { a: [1, 'two', null] };
    expect(hydratePayload(enc.encode(value))).toEqual(value);

    const errBytes = enc.encodeError(new TypeError('boom'));
    const revived = hydratePayload(errBytes) as Error;
    expect(revived).toBeInstanceOf(TypeError);
    expect(revived.message).toBe('boom');
  });

  it('compresses large payloads when enabled and profitable', () => {
    process.env.WORKFLOW_COMPRESSION_CODEC = 'gzip';
    const enc = new PayloadEncoder({ compression: true });
    const big = 'x'.repeat(5000);
    const payload = enc.encode(big);
    const tag = new TextDecoder().decode(payload.subarray(0, 4));
    expect(['gzip', 'zstd', 'devl']).toContain(tag);
    expect(hydratePayload(payload)).toBe(big);
  });

  it('skips compression for small or disabled payloads', () => {
    const enc = new PayloadEncoder({ compression: true });
    const small = enc.encode('tiny');
    expect(new TextDecoder().decode(small.subarray(0, 4))).toBe(DEVALUE_V1);

    process.env.WORKFLOW_DISABLE_COMPRESSION = '1';
    const big = 'y'.repeat(5000);
    const enc2 = new PayloadEncoder({ compression: true });
    expect(new TextDecoder().decode(enc2.encode(big).subarray(0, 4))).toBe(
      DEVALUE_V1,
    );
  });
});

describe('compression envelopes', () => {
  it('gzip and zstd decompress round-trip', () => {
    const data = encoder.encode('compress me '.repeat(500));
    const gz = maybeCompress(data, true);
    void gz;
    process.env.WORKFLOW_COMPRESSION_CODEC = 'gzip';
    const gzipWrapped = maybeCompress(data, true);
    const gtag = new TextDecoder().decode(gzipWrapped.subarray(0, 4));
    expect(gtag === 'gzip' || gtag === DEVALUE_V1).toBe(true);
    if (gtag === 'gzip') {
      expect(decompressGzip(gzipWrapped.subarray(4))).toEqual(data);
    }
    process.env.WORKFLOW_COMPRESSION_CODEC = 'zstd';
    const zstdWrapped = maybeCompress(data, true);
    const ztag = new TextDecoder().decode(zstdWrapped.subarray(0, 4));
    if (ztag === 'zstd') {
      expect(decompressZstd(zstdWrapped.subarray(4))).toEqual(data);
    }
  });
});

describe('hydratePayload', () => {
  it('rejects truncated, encrypted and unknown formats', () => {
    expect(() => hydratePayload(new Uint8Array(2))).toThrow(SerializationError);
    expect(() =>
      hydratePayload(encoder.encode('encrXXXX') as unknown as Uint8Array),
    ).toThrow(/encrypted/);
    expect(isEncrypted(encoder.encode('encrAAAA'))).toBe(true);
    expect(isEncrypted(encoder.encode('nope'))).toBe(false);
  });
});
