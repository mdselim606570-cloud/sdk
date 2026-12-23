import { describe, expect, it } from 'vitest';

import { envVar, getEnv } from './index.js';

describe('getEnv', () => {
  it('exposes process.env vars and caches', () => {
    process.env.KHULNASOFT_TEST_VAR = 'hello';
    const env = getEnv();
    expect(envVar('KHULNASOFT_TEST_VAR')).toBe('hello');
    expect(getEnv()).toBe(env);
    delete process.env.KHULNASOFT_TEST_VAR;
  });
});
