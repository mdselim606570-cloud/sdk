import { afterEach, describe, expect, it, vi } from 'vitest';

import { envVar, getDeadline, getEnv, metric, waitUntil } from './index.js';
import { withHeaders } from '@khulnasoft/headers';

describe('getEnv', () => {
  it('exposes process.env vars and caches', () => {
    process.env.KHULNASOFT_TEST_VAR = 'hello';
    const env = getEnv();
    expect(envVar('KHULNASOFT_TEST_VAR')).toBe('hello');
    expect(getEnv()).toBe(env);
    delete process.env.KHULNASOFT_TEST_VAR;
  });
});

describe('invocation helpers', () => {
  afterEach(() => {
    delete process.env.KHULNASOFT_DEADLINE;
    delete (globalThis as Record<string, unknown>).__khulnasoft_send_metric__;
  });

  it('waitUntil forwards to the context callback', async () => {
    const seen: Promise<unknown>[] = [];
    await withHeaders(
      {
        headers: {},
        waitUntil: (p) => seen.push(p),
      },
      async () => {
        let done = false;
        waitUntil(Promise.resolve().then(() => { done = true; }));
        await seen[0];
        expect(done).toBe(true);
      },
    );
  });

  it('waitUntil swallows rejections without context', async () => {
    waitUntil(Promise.reject(new Error('x')));
    await new Promise((r) => setImmediate(r));
  });

  it('getDeadline reads context then env', () => {
    expect(getDeadline()).toBeNull();
    process.env.KHULNASOFT_DEADLINE = '2030-01-01T00:00:00Z';
    expect(getDeadline()?.toISOString()).toBe('2030-01-01T00:00:00.000Z');
    delete process.env.KHULNASOFT_DEADLINE;

    const deadline = new Date('2031-06-01T00:00:00Z');
    withHeaders({ headers: {}, deadline }, () => {
      expect(getDeadline()).toBe(deadline);
    });
  });

  it('metric dispatches to the runtime hook and never throws', () => {
    const spy = vi.fn();
    (globalThis as Record<string, unknown>).__khulnasoft_send_metric__ = spy;
    metric('queue_depth', 3, { topic: 'jobs' });
    expect(spy).toHaveBeenCalledWith('queue_depth', 3, { topic: 'jobs' });

    (globalThis as Record<string, unknown>).__khulnasoft_send_metric__ = () => {
      throw new Error('boom');
    };
    expect(() => metric('x', 1)).not.toThrow();
  });
});
