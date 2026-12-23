import { describe, expect, it, vi } from 'vitest';

import {
  localIdentity,
  PassportClient,
  resolveIdentity,
} from './index.js';

describe('resolveIdentity', () => {
  it('uses explicit identity first', () => {
    const id = { id: 'u1' };
    expect(resolveIdentity({ identity: id })).toBe(id);
  });

  it('honors KHULNASOFT_LOCAL_IDENTITY and falls back to local dev', () => {
    expect(
      resolveIdentity({}, { KHULNASOFT_LOCAL_IDENTITY: 'custom' } as NodeJS.ProcessEnv).id,
    ).toBe('custom');
    expect(resolveIdentity({}, {} as NodeJS.ProcessEnv).isLocal).toBe(true);
  });

  it('localIdentity applies overrides', () => {
    expect(localIdentity({ id: 'x' }).id).toBe('x');
  });
});

describe('PassportClient', () => {
  it('returns whoami without network', () => {
    const client = new PassportClient({
      identity: { id: 'u9' },
      token: 't',
      fetchImpl: vi.fn() as unknown as typeof fetch,
    });
    expect(client.whoami().id).toBe('u9');
  });
});
