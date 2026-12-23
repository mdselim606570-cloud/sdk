import { parse, stringify } from 'devalue';

import {
  decompressGzip,
  decompressZstd,
  GZIP_PREFIX,
  maybeCompress,
  ZSTD_PREFIX,
} from './compression.js';
import {
  encryptEnvelope,
  openEnvelope,
  openSealedEnvelope,
  sealEnvelope,
} from './encryption.js';
import { RemoteError } from './errors.js';
import { ERROR_REDUCERS, ERROR_REVIVERS } from './error-serde.js';
import { reduceInstance, reviveInstance } from './serde.js';

export const FORMAT_PREFIX_LENGTH = 4;

export const DEVALUE_V1 = 'devl';
export const GZIP_FORMAT = GZIP_PREFIX;
export const ZSTD_FORMAT = ZSTD_PREFIX;
export const ENCRYPTED_FORMAT = 'encr';
export const SEALED_FORMAT = 'encp';

const ENCRYPTED_FORMATS = [ENCRYPTED_FORMAT, SEALED_FORMAT] as const;

export class SerializationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SerializationError';
  }
}

// `Instance` must precede the error reducers so registered exception
// classes keep their custom serialization (Python parity).
const REDUCERS = { Instance: reduceInstance, ...ERROR_REDUCERS };
const REVIVERS = { Instance: reviveInstance, ...ERROR_REVIVERS };

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface PayloadEncoderOptions {
  /** Wrap large payloads in gzip/zstd for spec-v5+ runs. */
  compression?: boolean;
  /** Symmetric run key for `encr` payloads. */
  encryptionKey?: Uint8Array;
  /** X25519 public key for `encp` payloads sealed to a run. */
  recipientPublicKey?: Uint8Array;
}

/** Encode workflow payload values and errors. */
export class PayloadEncoder {
  private readonly compression: boolean;
  private readonly encryptionKey?: Uint8Array;
  private readonly recipientPublicKey?: Uint8Array;

  constructor(options: PayloadEncoderOptions = {}) {
    if (options.encryptionKey !== undefined && options.recipientPublicKey !== undefined) {
      throw new Error('A payload encoder cannot both encrypt and seal');
    }
    this.compression = options.compression ?? false;
    if (options.encryptionKey !== undefined) this.encryptionKey = options.encryptionKey;
    if (options.recipientPublicKey !== undefined) {
      this.recipientPublicKey = options.recipientPublicKey;
    }
  }

  /** Encode a value to a format-prefixed payload (no frame header). */
  encode(value: unknown): Uint8Array {
    return this.wrap(encodeDevalue(value));
  }

  /** Encode an error, falling back to a serializable summary. */
  encodeError(error: unknown): Uint8Array {
    let encoded: Uint8Array;
    try {
      encoded = encodeDevalue(error);
    } catch (encodeError) {
      const name = error instanceof Error ? error.name : 'Error';
      encoded = encodeDevalue(
        new RemoteError(
          `${name} could not be serialized: ${
            encodeError instanceof Error ? encodeError.message : String(encodeError)
          }`,
          { name },
        ),
      );
    }
    return this.wrap(encoded);
  }

  private wrap(encoded: Uint8Array): Uint8Array {
    let payload = maybeCompress(encoded, this.compression);
    if (this.recipientPublicKey !== undefined) {
      payload = concatBytes([
        encoder.encode(SEALED_FORMAT),
        sealEnvelope(this.recipientPublicKey, payload),
      ]);
    } else if (this.encryptionKey !== undefined) {
      payload = concatBytes([
        encoder.encode(ENCRYPTED_FORMAT),
        encryptEnvelope(this.encryptionKey, payload),
      ]);
    }
    return payload;
  }
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function encodeDevalue(value: unknown): Uint8Array {
  const text = stringify(value, REDUCERS);
  const body = encoder.encode(text);
  const payload = new Uint8Array(FORMAT_PREFIX_LENGTH + body.length);
  payload.set(encoder.encode(DEVALUE_V1), 0);
  payload.set(body, FORMAT_PREFIX_LENGTH);
  return payload;
}

function decodeFormat(
  data: Uint8Array,
  what: string,
): [prefix: string, payload: Uint8Array] {
  if (data.length < FORMAT_PREFIX_LENGTH) {
    throw new SerializationError(
      `${what} is too short to carry a format prefix: ${data.length} bytes`,
    );
  }
  return [
    decoder.decode(data.subarray(0, FORMAT_PREFIX_LENGTH)),
    data.subarray(FORMAT_PREFIX_LENGTH),
  ];
}

/** Whether decoding `data` would need the run's key material. */
export function isEncrypted(data: unknown): boolean {
  if (!(data instanceof Uint8Array)) return false;
  if (data.length < FORMAT_PREFIX_LENGTH) return false;
  const prefix = decoder.decode(data.subarray(0, FORMAT_PREFIX_LENGTH));
  return (ENCRYPTED_FORMATS as readonly string[]).includes(prefix);
}

/**
 * Decode a format-prefixed payload written by either SDK: `devl` devalue,
 * optionally wrapped in `gzip`/`zstd` and `encr`/`encp` encryption.
 * `key` is the run's 32-byte key material, needed for encrypted payloads.
 */
export function hydratePayload(
  data: Uint8Array,
  what = 'a payload',
  key?: Uint8Array,
): unknown {
  if (!(data instanceof Uint8Array)) {
    throw new SerializationError(
      `${what} is not serialized data: ${typeof data}`,
    );
  }
  let [prefix, payload] = decodeFormat(data, what);
  if ((ENCRYPTED_FORMATS as readonly string[]).includes(prefix)) {
    if (key === undefined) {
      throw new SerializationError(
        prefix === ENCRYPTED_FORMAT
          ? `${what} is encrypted, and no key was resolved for the run that wrote it`
          : `${what} is sealed, and no key was resolved for the run it is addressed to`,
      );
    }
    try {
      payload =
        prefix === ENCRYPTED_FORMAT
          ? openEnvelope(key, payload)
          : openSealedEnvelope(key, payload);
    } catch (error) {
      throw new SerializationError(
        `Cannot decrypt ${what}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error },
      );
    }
    [prefix, payload] = decodeFormat(payload, what);
  }
  if (prefix === GZIP_FORMAT || prefix === ZSTD_FORMAT) {
    try {
      payload =
        prefix === GZIP_FORMAT ? decompressGzip(payload) : decompressZstd(payload);
    } catch (error) {
      throw new SerializationError(
        `Cannot decompress ${what}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error },
      );
    }
    [prefix, payload] = decodeFormat(payload, what);
  }
  if (prefix === DEVALUE_V1) {
    try {
      return parse(decoder.decode(payload), REVIVERS);
    } catch (error) {
      throw new SerializationError(
        `Cannot deserialize ${what}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error },
      );
    }
  }
  throw new SerializationError(
    `${what} has an unknown serialization format: '${prefix}'`,
  );
}
