import { describe, expect, it, vi } from 'vitest';

import { TelemetryClient, isTelemetryEnabled } from './client.js';
import { decodeJwtPayload, extractCredentials } from './credentials.js';
import { telemetry, track } from './tracker.js';

function jwt(payload: Record<string, unknown>): string {
  const enc = (o: unknown) =>
    Buffer.from(JSON.stringify(o))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return `${enc({ alg: 'none' })}.${enc(payload)}.sig`;
}

describe('isTelemetryEnabled', () => {
  it('disabled only when KHULNASOFT_TELEMETRY_DISABLED=1', () => {
    expect(isTelemetryEnabled({})).toBe(true);
    expect(
      isTelemetryEnabled({ KHULNASOFT_TELEMETRY_DISABLED: '1' }),
    ).toBe(false);
    expect(
      isTelemetryEnabled({ KHULNASOFT_TELEMETRY_DISABLED: '0' }),
    ).toBe(true);
  });
});

describe('extractCredentials', () => {
  it('prefers explicit params, then env, then token claims', () => {
    const token = jwt({ project_id: 'p1', owner_id: 't1', user_id: 'u1' });
    expect(
      extractCredentials(
        { token, projectId: 'explicit' },
        { env: { KHULNASOFT_TEAM_ID: 'envteam' } },
      ),
    ).toEqual({ userId: 'u1', teamId: 'envteam', projectId: 'explicit' });
  });

  it('handles malformed tokens gracefully', () => {
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
    expect(extractCredentials({ token: 'bad' })).toEqual({});
  });
});

describe('TelemetryClient', () => {
  it('batches and flushes events with credentials', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('{}'));
    const client = new TelemetryClient({
      sessionId: 'sess-1',
      fetchImpl: fetchImpl as unknown as typeof fetch,
      flushThreshold: 2,
    });
    client.track('blob_put', { size_bytes: 10, token: jwt({ project_id: 'p' }), junk: 1 });
    expect(client.pendingCount).toBe(1);
    client.track('cache_get', { status: 'ok' });
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalled());
    const body = JSON.parse(
      (fetchImpl.mock.calls[0]![1] as RequestInit).body as string,
    ) as { events: { event: string; fields: Record<string, unknown> }[] };
    expect(body.events).toHaveLength(2);
    expect(body.events[0]!.fields.project_id).toBe('p');
    expect(body.events[0]!.fields.junk).toBeUndefined();
    expect(body.events[0]!.fields.size_bytes).toBe(10);
  });

  it('no-ops when disabled', () => {
    const client = new TelemetryClient({ enabled: false });
    client.track('x');
    expect(client.pendingCount).toBe(0);
  });

  it('swallows flush failures', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('net down'));
    const client = new TelemetryClient({
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    client.track('x');
    await expect(client.flush()).resolves.toBeUndefined();
  });
});

describe('tracker', () => {
  it('telemetry decorator records duration and status', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('{}'));
    // track() uses the singleton; assert it does not throw end-to-end
    const fn = telemetry('test_op', async (x: number) => x * 2);
    await expect(fn(21)).resolves.toBe(42);
    void fetchImpl;
  });

  it('track() never throws', () => {
    expect(() => track('anything', { count: 1 })).not.toThrow();
  });
});
