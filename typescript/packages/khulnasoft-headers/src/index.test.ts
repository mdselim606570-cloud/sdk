import { describe, expect, it } from 'vitest';

import {
  geolocation,
  getHeader,
  getHeaders,
  ipAddress,
  setHeaders,
  withHeaders,
} from './index.js';

describe('headers context', () => {
  it('reads headers set via withHeaders', () => {
    withHeaders({ 'x-tenant': 'acme' }, () => {
      expect(getHeaders()['x-tenant']).toBe('acme');
      expect(getHeader('X-Tenant')).toBe('acme');
      expect(getHeader('missing')).toBeUndefined();
    });
    expect(getHeaders()).toEqual({});
  });

  it('setHeaders replaces the store', () => {
    withHeaders({ a: '1' }, () => {
      setHeaders({ b: '2' });
      expect(getHeaders()).toEqual({ b: '2' });
    });
  });

  it('exposes ip and geo', () => {
    withHeaders(
      { headers: {}, ipAddress: '1.2.3.4', geo: { country: 'US' } },
      () => {
        expect(ipAddress()).toBe('1.2.3.4');
        expect(geolocation().country).toBe('US');
      },
    );
  });

  it('isolates concurrent async contexts', async () => {
    const results = await Promise.all([
      withHeaders({ who: 'a' }, async () => {
        await new Promise((r) => setTimeout(r, 5));
        return getHeader('who');
      }),
      withHeaders({ who: 'b' }, async () => {
        await new Promise((r) => setTimeout(r, 1));
        return getHeader('who');
      }),
    ]);
    expect(results).toEqual(['a', 'b']);
  });
});
