import { describe, expect, it } from 'vitest';

import {
  identityFieldsFromClaims,
  isPassportIssuer,
  PassportDevelopmentIdentity,
  PassportIdentity,
  PassportIdentityError,
  PASSPORT_ISSUER,
} from './models.js';
import { resolveToken } from './resolve.js';

function claims(overrides: Record<string, unknown> = {}) {
  return {
    typ: 'passport',
    iss: `${PASSPORT_ISSUER}/acme`,
    aud: 'https://khulnasoft.com/acme/prod/us',
    sub: 'owner:acme:connector:c1:principal:u1',
    owner: 'acme',
    connector_id: 'c1',
    external_sub: 'u1',
    external_iss: 'https://idp.example.com',
    project_id: 'prj_1',
    project: 'web',
    environment: 'production',
    email: 'u@x.com',
    ...overrides,
  };
}

describe('isPassportIssuer', () => {
  it('accepts root and owner-scoped issuers', () => {
    expect(isPassportIssuer(PASSPORT_ISSUER)).toBe(true);
    expect(isPassportIssuer(`${PASSPORT_ISSUER}/acme`)).toBe(true);
    expect(isPassportIssuer(`${PASSPORT_ISSUER}/Bad_Slug`)).toBe(false);
    expect(isPassportIssuer('https://evil.com')).toBe(false);
  });
});

describe('identityFieldsFromClaims', () => {
  it('derives fields from valid claims', () => {
    const f = identityFieldsFromClaims(claims());
    expect(f.subject).toContain('principal:u1');
    expect(f.owner.slug).toBe('acme');
    expect(f.project?.id).toBe('prj_1');
    expect(f.connector_id).toBe('c1');
  });

  it('rejects non-passport and malformed claims', () => {
    expect(() => identityFieldsFromClaims(claims({ typ: 'oidc' }))).toThrow(
      PassportIdentityError,
    );
    expect(() => identityFieldsFromClaims(claims({ sub: undefined }))).toThrow(
      /missing a "sub" claim/,
    );
    expect(() => identityFieldsFromClaims(claims({ iss: 'nope' }))).toThrow(
      /issuer/,
    );
  });
});

describe('PassportIdentity', () => {
  it('builds from claims and omits token from toJSON', () => {
    const id = new PassportIdentity({
      payload: claims(),
      tokenSource: 'header',
      verified: true,
      token: 'secret-jwt',
    });
    expect(id.verified).toBe(true);
    expect(id.email).toBe('u@x.com');
    expect(id.toJSON()).not.toHaveProperty('token');
    expect(JSON.stringify(id)).not.toContain('secret-jwt');
  });

  it('equals ignores payload and token', () => {
    const a = new PassportIdentity({
      payload: claims({ extra: 1 }),
      tokenSource: 'header',
      verified: true,
    });
    const b = new PassportIdentity({
      payload: claims({ extra: 2 }),
      tokenSource: 'header',
      verified: true,
      token: 'x',
    });
    expect(a.equals(b)).toBe(true);
  });
});

describe('PassportDevelopmentIdentity', () => {
  it('renders dev claims with defaults', () => {
    const dev = new PassportDevelopmentIdentity({}, {});
    const c = dev.toClaims();
    expect(c['typ']).toBe('passport');
    expect(c['iss']).toBe(`${PASSPORT_ISSUER}/local`);
    expect(c['sub']).toContain('principal:test-user');
    expect(c['owner_id']).toBeUndefined();
  });

  it('env vars fill unset fields, explicit null clears', () => {
    const env = { KHULNASOFT_PASSPORT_DEV_OWNER: 'envowner' } as NodeJS.ProcessEnv;
    const dev = new PassportDevelopmentIdentity({}, env);
    expect(dev.owner).toBe('envowner');
    const cleared = new PassportDevelopmentIdentity(
      { external_issuer: null },
      { KHULNASOFT_PASSPORT_DEV_EXTERNAL_ISSUER: 'https://x' } as NodeJS.ProcessEnv,
    );
    expect(cleared.external_issuer).toBeUndefined();
  });
});

describe('resolveToken', () => {
  it('prefers bearer header, then cookie, then body', () => {
    expect(
      resolveToken({ headers: { authorization: 'Bearer abc' } })?.token,
    ).toBe('abc');
    expect(
      resolveToken({
        headers: { cookie: 'x=1; __Host-khulnasoft-passport=ck' },
      })?.source,
    ).toBe('cookie');
    expect(resolveToken({ cookies: { '__Host-khulnasoft-passport': 'c2' } })?.token).toBe('c2');
    expect(resolveToken({ bodyToken: 'b' })?.source).toBe('body');
    expect(resolveToken({})).toBeNull();
  });
});
