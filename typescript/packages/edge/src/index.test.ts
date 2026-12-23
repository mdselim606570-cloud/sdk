import { describe, expect, it } from 'vitest';

import {
  clearRequestContext,
  getRequestContext,
  getRequestInfo,
  geolocation,
  ipAddress,
  setRequestContext,
  waitUntil,
} from './index.js';

function req(headers: Record<string, string>): Request {
  return new Request('https://example.com/', { headers });
}

describe('ipAddress', () => {
  it('prefers x-forwarded-for first hop', () => {
    expect(
      ipAddress(req({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' })),
    ).toBe('1.2.3.4');
  });
  it('falls back to cf-connecting-ip', () => {
    expect(ipAddress(req({ 'cf-connecting-ip': '9.9.9.9' }))).toBe('9.9.9.9');
  });
  it('returns undefined with no headers', () => {
    expect(ipAddress(req({}))).toBeUndefined();
  });
});

describe('geolocation', () => {
  it('reads vercel headers', () => {
    const geo = geolocation(
      req({
        'x-vercel-ip-country': 'US',
        'x-vercel-ip-country-region': 'CA',
        'x-vercel-ip-city': 'San Francisco',
      }),
    );
    expect(geo).toEqual({
      country: 'US',
      region: 'CA',
      city: 'San Francisco',
    });
  });
  it('reads cloudflare headers', () => {
    const geo = geolocation(req({ 'cf-ipcountry': 'DE', 'cf-ipcity': 'Berlin' }));
    expect(geo.country).toBe('DE');
    expect(geo.city).toBe('Berlin');
  });
  it('returns empty object when absent', () => {
    expect(geolocation(req({}))).toEqual({});
  });
});

describe('waitUntil', () => {
  it('forwards promise to execution context', async () => {
    const seen: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => seen.push(p) };
    let done = false;
    waitUntil(
      Promise.resolve().then(() => {
        done = true;
      }),
      ctx,
    );
    await seen[0];
    expect(done).toBe(true);
  });

  it('swallows rejection without context', async () => {
    waitUntil(Promise.reject(new Error('x')));
    await new Promise((r) => setImmediate(r));
  });
});

describe('request context', () => {
  it('stores and clears context', () => {
    setRequestContext({ request: req({}), geo: {}, waitUntil: () => {} });
    expect(getRequestContext()).toBeDefined();
    clearRequestContext();
    expect(getRequestContext()).toBeUndefined();
  });

  it('getRequestInfo combines ip and geo', () => {
    const info = getRequestInfo(
      req({ 'cf-connecting-ip': '1.1.1.1', 'cf-ipcountry': 'US' }),
    );
    expect(info.ip).toBe('1.1.1.1');
    expect(info.geo.country).toBe('US');
  });
});
