import { parse, stringify } from 'devalue';

import {
  decompressGzip,
  decompressZstd,
  GZIP_PREFIX,
  maybeCompress,
  ZSTD_PREFIX,
} from './compression.js';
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
}

/** Encode workflow payload values and errors. */
export class PayloadEncoder {
  private readonly compression: boolean;

  constructor(options: PayloadEncoderOptions = {}) {
    this.compression = options.compression ?? false;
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
    const compressed = maybeCompress(encoded, this.compression);
    return compressed;
  }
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
 * optionally wrapped in `gzip`/`zstd`. `encr`/`encp` payloads require the
 * run's key material, which is not yet supported.
 */
export function hydratePayload(data: Uint8Array, what = 'a payload'): unknown {
  if (!(data instanceof Uint8Array)) {
    throw new SerializationError(
      `${what} is not serialized data: ${typeof data}`,
    );
  }
  let [prefix, payload] = decodeFormat(data, what);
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
  if ((ENCRYPTED_FORMATS as readonly string[]).includes(prefix)) {
    throw new SerializationError(
      `${what} is encrypted and cannot be read without the run's key material`,
    );
  }
  throw new SerializationError(
    `${what} has an unknown serialization format: '${prefix}'`,
  );
}
