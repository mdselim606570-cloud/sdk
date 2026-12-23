import {
  constants as zlibConstants,
  gzipSync,
  gunzipSync,
  zstdCompressSync,
  zstdDecompressSync,
} from 'node:zlib';

export const COMPRESSION_MIN_BYTES = 1024;
export const COMPRESSION_MIN_SAVINGS_RATIO = 0.05;
export const ZSTD_LEVEL = 3;

export const GZIP_PREFIX = 'gzip';
export const ZSTD_PREFIX = 'zstd';

export class DecompressionError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'DecompressionError';
  }
}

/**
 * Compress `data` when the target run supports it and doing so pays off.
 * `enabled` corresponds to runs advertising spec version 5+.
 */
export function maybeCompress(data: Uint8Array, enabled: boolean): Uint8Array {
  if (
    !enabled ||
    data.length < COMPRESSION_MIN_BYTES ||
    process.env.WORKFLOW_DISABLE_COMPRESSION === '1'
  ) {
    return data;
  }

  let prefix: string;
  let compressed: Uint8Array;
  if (process.env.WORKFLOW_COMPRESSION_CODEC === 'gzip') {
    prefix = GZIP_PREFIX;
    compressed = new Uint8Array(gzipSync(data, { level: 6 }));
  } else {
    prefix = ZSTD_PREFIX;
    compressed = compressZstd(data);
  }

  const wrapped = new Uint8Array(prefix.length + compressed.length);
  wrapped.set(new TextEncoder().encode(prefix), 0);
  wrapped.set(compressed, prefix.length);
  if (wrapped.length >= data.length * (1 - COMPRESSION_MIN_SAVINGS_RATIO)) {
    return data;
  }
  return wrapped;
}

export function compressZstd(data: Uint8Array): Uint8Array {
  return new Uint8Array(
    zstdCompressSync(data, {
      params: { [zlibConstants.ZSTD_c_compressionLevel]: ZSTD_LEVEL },
    }),
  );
}

export function decompressGzip(data: Uint8Array): Uint8Array {
  try {
    return new Uint8Array(gunzipSync(data));
  } catch (error) {
    throw new DecompressionError(
      `invalid gzip data: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

export function decompressZstd(data: Uint8Array): Uint8Array {
  try {
    return new Uint8Array(zstdDecompressSync(data));
  } catch (error) {
    throw new DecompressionError(
      `invalid zstd data: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
