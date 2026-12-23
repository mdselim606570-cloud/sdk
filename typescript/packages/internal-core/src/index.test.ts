import { describe, expect, it, vi } from 'vitest';

import {
  CURRENT_REGION,
  KhulnasoftApiError,
  KhulnasoftClient,
  KhulnasoftServiceOptionsError,
  KhulnasoftTimeoutError,
  ServiceOptions,
  collectServiceOptions,
  coerceDurationMs,
  mergeServiceOptions,
  parseDurationMs,
  resolveRegion,
  retryDelayMs,
} from './index.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('KhulnasoftClient', () => {
  it('sends auth header, builds URL with query', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    const client = new KhulnasoftClient({
      baseUrl: 'https://api.test/',
      token: 'tok',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const res = await client.get<{ ok: boolean }>('/v1/things', {
      query: { limit: 10, skip: undefined },
    });
    expect(res.ok).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.test/v1/things?limit=10');
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer tok');
  });

  it('throws KhulnasoftApiError on non-2xx with message', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(jsonResponse(422, { message: 'bad input' }));
    const client = new KhulnasoftClient({
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.get('/x')).rejects.toMatchObject({
      name: 'KhulnasoftApiError',
      status: 422,
      message: 'bad input',
    });
  });

  it('returns undefined for 204', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    const client = new KhulnasoftClient({
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.delete('/x')).resolves.toBeUndefined();
  });

  it('times out via abort', async () => {
    const fetchImpl = vi.fn().mockImplementation(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          );
        }),
    );
    const client = new KhulnasoftClient({
      timeoutMs: 10,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.get('/slow')).rejects.toBeInstanceOf(
      KhulnasoftTimeoutError,
    );
  });
});

describe('retryDelayMs', () => {
  it('exponential backoff capped at max', () => {
    const policy = { backoffBase: 0.1, backoffMax: 0.25 };
    expect(retryDelayMs(policy, 0)).toBe(100);
    expect(retryDelayMs(policy, 1)).toBe(200);
    expect(retryDelayMs(policy, 5)).toBe(250);
  });
});

describe('region', () => {
  it('passes strings through and resolves CURRENT_REGION', () => {
    expect(resolveRegion('us-east-1')).toBe('us-east-1');
    expect(
      resolveRegion(CURRENT_REGION, { env: { KHULNASOFT_REGION: 'eu-west' } }),
    ).toBe('eu-west');
    expect(resolveRegion(CURRENT_REGION, { env: {} })).toBeNull();
    expect(resolveRegion(null, { fallback: 'ap-south' })).toBe('ap-south');
  });
});

describe('time', () => {
  it('coerces seconds to ms', () => {
    expect(coerceDurationMs(1.5)).toBe(1500);
    expect(coerceDurationMs(500, 'ms')).toBe(500);
    expect(() => coerceDurationMs(NaN)).toThrow(TypeError);
  });

  it('parses optional durations', () => {
    expect(parseDurationMs(undefined)).toBeUndefined();
    expect(parseDurationMs(2)).toBe(2000);
  });
});

describe('service options', () => {
  class BlobOptions extends ServiceOptions {
    static override serviceOptionsKey() {
      return BlobOptions;
    }
  }
  class QueueOptions extends ServiceOptions {
    static override serviceOptionsKey() {
      return QueueOptions;
    }
  }

  it('collects and merges by logical service', () => {
    const blob = new BlobOptions();
    const map = collectServiceOptions([blob]);
    expect(map.get(BlobOptions)).toBe(blob);

    const merged = mergeServiceOptions(map, [new QueueOptions()]);
    expect(merged.size).toBe(2);
  });

  it('rejects duplicates and non-ServiceOptions', () => {
    expect(() => collectServiceOptions([new BlobOptions(), new BlobOptions()])).toThrow(
      KhulnasoftServiceOptionsError,
    );
    expect(() =>
      collectServiceOptions([{} as ServiceOptions]),
    ).toThrow(KhulnasoftServiceOptionsError);
  });
});
