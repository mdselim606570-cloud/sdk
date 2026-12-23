import { describe, expect, it } from 'vitest';

import {
  decodeOidcPayload,
  getCredentials,
  OidcClient,
} from './index.js';

function jwt(payload: Record<string, unknown>): string {
  const enc = (o: unknown) =>
    Buffer.from(JSON.stringify(o))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return `${enc({ alg: 'none' })}.${enc(payload)}.sig`;
}

describe('decodeOidcPayload', () => {
  it('decodes claims and rejects garbage', () => {
    expect(decodeOidcPayload(jwt({ sub: 'u1' }))).toEqual({ sub: 'u1' });
    expect(decodeOidcPayload('bad')).toBeNull();
  });
});

describe('getCredentials', () => {
  it('uses explicit token and extracts exp', () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const creds = getCredentials({ token: jwt({ exp }) });
    expect(creds.expiresAt).toBe(exp * 1000);
  });

  it('falls back to env var and throws when absent', () => {
    process.env.KHULNASOFT_OIDC_TOKEN = jwt({});
    expect(getCredentials().token).toBe(process.env.KHULNASOFT_OIDC_TOKEN);
    delete process.env.KHULNASOFT_OIDC_TOKEN;
    expect(() => getCredentials()).toThrow(/No OIDC token/);
  });
});

describe('OidcClient', () => {
  it('exposes claims and expiry', () => {
    const client = new OidcClient({ token: jwt({ sub: 'u' }) });
    expect(client.claims()).toEqual({ sub: 'u' });
    expect(client.isExpired()).toBe(false);
  });
});
