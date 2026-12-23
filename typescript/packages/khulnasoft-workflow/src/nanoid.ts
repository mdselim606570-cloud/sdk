import { randomBytes } from 'node:crypto';

// This alphabet uses `A-Za-z0-9_-` symbols, ordered for gzip/brotli
// compression — identical to the JS nanoid url-alphabet.
export const URL_ALPHABET =
  'useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict';
export const DEFAULT_SIZE = 21;

type RandomBytes = (n: number) => Uint8Array;

function detectPrng(): RandomBytes {
  return (n) => new Uint8Array(randomBytes(n));
}

function clz32(n: number): number {
  n = n >>> 0;
  if (n === 0) return 32;
  return 31 - Math.floor(Math.log2(n));
}

function customAlphabetGenerator(
  alphabet: string,
  defaultSize: number,
  getRandom: RandomBytes,
): (size?: number) => string {
  const alphabetLen = alphabet.length;
  if (alphabetLen === 0 || alphabetLen > 256) {
    throw new Error('Alphabet must contain between 1 and 256 symbols');
  }

  const mask = (2 << (31 - clz32((alphabetLen - 1) | 1))) - 1;
  const step = Math.ceil((1.6 * mask * defaultSize) / alphabetLen);

  return function generateId(size = defaultSize): string {
    if (size <= 0) throw new Error('Size must be positive');
    let id = '';
    for (;;) {
      const bytes = getRandom(step);
      for (let i = step - 1; i >= 0; i--) {
        const byteIndex = bytes[i]! & mask;
        if (byteIndex < alphabetLen) {
          id += alphabet[byteIndex];
          if (id.length >= size) return id;
        }
      }
    }
  };
}

/** Create a custom ID generator with a specific alphabet. */
export function customAlphabet(
  alphabet: string,
  size = DEFAULT_SIZE,
): (size?: number) => string {
  return customAlphabetGenerator(alphabet, size, detectPrng());
}

/**
 * Create a custom ID generator with a specific alphabet and PRNG returning
 * floats in [0, 1) — for deterministic IDs in tests and workflow replay.
 */
export function customRandom(
  alphabet: string,
  size: number,
  prng: () => number,
): (size?: number) => string {
  const getRandom: RandomBytes = (n) => {
    const bytes = new Uint8Array(n);
    for (let i = 0; i < n; i++) bytes[i] = Math.floor(prng() * 256);
    return bytes;
  };
  return customAlphabetGenerator(alphabet, size, getRandom);
}

/** Generate a Nano ID string using default cryptographically secure randomness. */
export function generate(
  alphabet = URL_ALPHABET,
  size = DEFAULT_SIZE,
): string {
  return customAlphabetGenerator(alphabet, size, detectPrng())(size);
}
