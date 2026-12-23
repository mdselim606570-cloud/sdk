import { describe, expect, it } from 'vitest';

import {
  normalizeName,
  sanitizeName,
  SanitizedName,
  validateName,
  validateSubscriptionPattern,
  validateTopicName,
  VQS_NAME_PATTERN,
} from './names.js';

describe('SanitizedName', () => {
  it('accepts VQS-safe names and rejects others', () => {
    expect(new SanitizedName('a-b_c').value).toBe('a-b_c');
    expect(() => new SanitizedName('')).toThrow(/non-empty/);
    expect(() => new SanitizedName('a b')).toThrow(/Invalid queue name/);
    expect(VQS_NAME_PATTERN.test('*')).toBe(false);
  });
});

describe('sanitizeName', () => {
  it('reversibly encodes unsafe characters', () => {
    expect(sanitizeName('a_b.c/d-e').value).toBe('a__b_Dc_Sd-e');
    expect(sanitizeName('héllo').value).toBe('h_E9llo');
    expect(sanitizeName('x').value).toBe('x');
    expect(sanitizeName(new SanitizedName('ok_name')).value).toBe('ok_name');
    expect(() => sanitizeName('')).toThrow(/non-empty/);
  });
});

describe('validators', () => {
  it('validateName/validateTopicName/validateSubscriptionPattern', () => {
    expect(validateName('topic')).toBe('topic');
    expect(validateTopicName('t-1_2')).toBe('t-1_2');
    expect(() => validateTopicName('bad name')).toThrow(/Invalid queue topic/);
    expect(validateSubscriptionPattern('*')).toBe('*');
    expect(validateSubscriptionPattern('wkf_*')).toBe('wkf_*');
    expect(() => validateSubscriptionPattern('bad name*')).toThrow(/Invalid queue topic/);
    expect(normalizeName('a.b').value).toBe('a_Db');
    expect(normalizeName(new SanitizedName('v')).value).toBe('v');
  });
});
