import { describe, expect, it } from 'vitest';

import {
  applyAttributeChanges,
  ATTRIBUTE_MAX_PER_RUN,
  AttributeValidationError,
  validateAttributeChanges,
  validateKey,
  validateValue,
} from './attributes.js';
import {
  customAlphabet,
  customRandom,
  DEFAULT_SIZE,
  generate,
  URL_ALPHABET,
} from './nanoid.js';
import { utf16CodeUnitLength } from './utils.js';

describe('attributes', () => {
  it('validates keys: empty, length, reserved prefix', () => {
    expect(() => validateKey('')).toThrow(AttributeValidationError);
    expect(() => validateKey('$sys')).toThrow(/reserved prefix/);
    expect(() => validateKey('$sys', true)).not.toThrow();
    expect(() => validateKey('k'.repeat(257))).toThrow(/exceeds limit/);
  });

  it('validates UTF-8 value byte length', () => {
    expect(() => validateValue('x'.repeat(256))).not.toThrow();
    expect(() => validateValue('x'.repeat(257))).toThrow(/byte length/);
    expect(() => validateValue('é'.repeat(200))).toThrow(/byte length/);
    expect(() => validateValue(null)).not.toThrow();
  });

  it('rejects duplicate keys and overflow beyond merge limit', () => {
    expect(() =>
      validateAttributeChanges([
        ['a', '1'],
        ['a', '2'],
      ]),
    ).toThrow(/more than once/);

    const existing = Array.from({ length: ATTRIBUTE_MAX_PER_RUN }, (_, i) => `k${i}`);
    expect(() =>
      validateAttributeChanges([['new', 'v']], { existingKeys: existing }),
    ).toThrow(/exceed limit/);
    // unsetting an existing key keeps the count under the limit
    expect(() =>
      validateAttributeChanges([['k0', null]], { existingKeys: existing }),
    ).not.toThrow();
  });

  it('applyAttributeChanges merges without mutating', () => {
    const existing = { a: '1', b: '2' };
    const merged = applyAttributeChanges(existing, [
      ['b', '3'],
      ['c', null],
      ['d', '4'],
    ]);
    expect(merged).toEqual({ a: '1', b: '3', d: '4' });
    expect(existing).toEqual({ a: '1', b: '2' });
  });
});

describe('nanoid', () => {
  it('generates URL-safe ids of the requested size', () => {
    const id = generate();
    expect(id).toHaveLength(DEFAULT_SIZE);
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(generate(URL_ALPHABET, 10)).toHaveLength(10);
  });

  it('customAlphabet restricts the symbol set', () => {
    const hex = customAlphabet('0123456789abcdef', 16);
    const id = hex();
    expect(id).toHaveLength(16);
    expect(id).toMatch(/^[0-9a-f]+$/);
    expect(hex(8)).toHaveLength(8);
    expect(() => customAlphabet('', 4)()).toThrow(/between 1 and 256/);
    expect(() => generate('abc', 0)).toThrow(/positive/);
  });

  it('customRandom is deterministic for a seeded prng', () => {
    let state = 42;
    const prng = () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };
    const gen = customRandom('0123456789', 10, prng);
    state = 42;
    const a = customRandom('0123456789', 10, prng)();
    state = 42;
    const b = gen();
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9]+$/);
    expect(a).toHaveLength(10);
  });
});

describe('utf16CodeUnitLength', () => {
  it('counts UTF-16 code units like Python len(str)', () => {
    expect(utf16CodeUnitLength('abc')).toBe(3);
    expect(utf16CodeUnitLength('𝄞')).toBe(2);
    expect(utf16CodeUnitLength('é')).toBe(1);
  });
});
