import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getRun, WorkflowRunFailedError } from './run.js';
import { encodeValue } from './streams.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;
const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(() => {
  spy.mockReset();
});

function framedResponse(values: unknown[]): Response {
  const parts = values.map((v) => encodeValue(v));
  const total = parts.reduce((n, p) => n + p.length, 0);
  const body = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }
  return new Response(body.buffer as ArrayBuffer, { status: 200 });
}

describe('Run', () => {
  it('reads status and attributes', async () => {
    spy
      .mockResolvedValueOnce(json(200, { status: 'running' }))
      .mockResolvedValueOnce(json(200, { region: 'us' }));
    const r = getRun('r1', { fetchImpl });
    expect(await r.status()).toBe('running');
    expect(await r.attributes()).toEqual({ region: 'us' });
  });

  it('returnValue throws on failed/cancelled and validates output', async () => {
    spy.mockResolvedValueOnce(
      json(200, { status: 'failed', value: 'boom', errorCode: 'E1' }),
    );
    const r = getRun('r2', { fetchImpl });
    await expect(r.returnValue()).rejects.toBeInstanceOf(
      WorkflowRunFailedError,
    );
  });

  it('returnValue applies output validator and rejects cancelled', async () => {
    const typed = getRun<number>('r3', {
      fetchImpl,
      outputValidator: (v) => Number(v),
    });
    spy.mockResolvedValueOnce(json(200, { status: 'completed', value: '21' }));
    expect(await typed.returnValue()).toBe(21);
    spy.mockResolvedValueOnce(json(200, { status: 'cancelled' }));
    await expect(typed.returnValue()).rejects.toThrow(/cancelled/);
  });

  it('terminate rejects overlong reasons', async () => {
    const r = getRun('r4', { fetchImpl });
    await expect(r.terminate({ reason: 'x'.repeat(513) })).rejects.toThrow(
      RangeError,
    );
  });

  it('terminate posts the reason', async () => {
    spy.mockResolvedValueOnce(json(200, {}));
    const r = getRun('r4b', { fetchImpl });
    await r.terminate({ reason: 'done' });
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/terminate');
    expect(JSON.parse(String(init.body))).toEqual({ reason: 'done' });
  });

  it('readable yields decoded stream values', async () => {
    spy.mockResolvedValueOnce(framedResponse([1, 'two', { three: 3 }]));
    const r = getRun('wrun_abc', { fetchImpl });
    const seen: unknown[] = [];
    for await (const c of r.readable()) seen.push(c);
    expect(seen).toEqual([1, 'two', { three: 3 }]);
  });

  it('readableBytes rejects non-byte chunks', async () => {
    spy.mockResolvedValueOnce(framedResponse(['not-bytes']));
    const r = getRun('wrun_def', { fetchImpl });
    await expect(async () => {
      for await (const _ of r.readableBytes()) void _;
    }).rejects.toThrow(/not bytes/);
  });

  it('streamInfo and listStreams', async () => {
    spy
      .mockResolvedValueOnce(json(200, { tailIndex: 4, closed: false }))
      .mockResolvedValueOnce(json(200, { streams: ['a', 'b'] }));
    const r = getRun('r7', { fetchImpl });
    expect(await r.streamInfo()).toEqual({ tailIndex: 4, closed: false });
    expect(await r.listStreams()).toEqual(['a', 'b']);
  });
});
