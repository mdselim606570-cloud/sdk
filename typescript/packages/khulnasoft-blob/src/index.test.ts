import { describe, expect, it, vi } from 'vitest';

import { BlobClient, getBlobService } from './index.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('BlobClient', () => {
  it('putJson serializes and posts to the blob path', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy.mockResolvedValueOnce(
      jsonResponse(200, { url: 'https://blob/x', pathname: 'a/b.json' }),
    );
    const blob = new BlobClient({ fetchImpl });
    const result = await blob.putJson('a/b.json', { k: 1 });
    expect(result.pathname).toBe('a/b.json');
    const [url, init] = spy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/v1/blob/a%2Fb.json');
    expect(init.method).toBe('PUT');
  });

  it('lists and iterates pages', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        jsonResponse(200, {
          blobs: [{ url: 'u1', pathname: 'a' }],
          cursor: 'c2',
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, { blobs: [{ url: 'u2', pathname: 'b' }] }),
      );
    const blob = new BlobClient({ fetchImpl });
    const seen: string[] = [];
    for await (const b of blob.iterate()) seen.push(b.pathname);
    expect(seen).toEqual(['a', 'b']);
  });

  it('getBlobService returns a client', () => {
    expect(getBlobService({ fetchImpl })).toBeInstanceOf(BlobClient);
  });
});
