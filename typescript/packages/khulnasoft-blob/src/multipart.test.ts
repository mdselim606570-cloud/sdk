import { describe, expect, it, vi } from 'vitest';

import { BlobClient } from './index.js';
import { putStream } from './multipart.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const c of chunks) controller.enqueue(c);
      controller.close();
    },
  });
}

describe('MultipartUpload via BlobClient', () => {
  it('creates, uploads parts, completes', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        json(200, { uploadId: 'up1', pathname: 'big.bin' }),
      )
      .mockResolvedValueOnce(json(200, { partNumber: 1, etag: 'e1' }))
      .mockResolvedValueOnce(json(200, { partNumber: 2, etag: 'e2' }))
      .mockResolvedValueOnce(json(200, { url: 'u', pathname: 'big.bin' }));

    const client = new BlobClient({ fetchImpl });
    const upload = await client.createMultipartUpload('big.bin');
    expect(upload.id).toBe('up1');
    await upload.uploadPart(2, new Uint8Array([2]));
    await upload.uploadPart(1, new Uint8Array([1]));
    const done = await upload.complete();
    expect(done.pathname).toBe('big.bin');
    expect(upload.partCount).toBe(2);
    // complete request carried parts sorted by partNumber
    const completeInit = spy.mock.calls[3]![1] as RequestInit;
    const sent = JSON.parse(completeInit.body as string) as {
      parts: { partNumber: number }[];
    };
    expect(sent.parts.map((p) => p.partNumber)).toEqual([1, 2]);
  });

  it('abort discards the upload and blocks further ops', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(json(200, { uploadId: 'up2', pathname: 'x' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const client = new BlobClient({ fetchImpl });
    const upload = await client.createMultipartUpload('x');
    await upload.abort();
    await expect(upload.uploadPart(1, 'a')).rejects.toThrow(/aborted/);
    await expect(upload.complete()).rejects.toThrow(/aborted/);
  });
});

describe('putStream', () => {
  it('uses single PUT below threshold', async () => {
    const http = {
      put: vi.fn().mockResolvedValue({ url: 'u', pathname: 's.bin' }),
      post: vi.fn(),
      get: vi.fn(),
      delete: vi.fn(),
      requestRaw: vi.fn(),
      request: vi.fn(),
      url: (p: string) => p,
    };
    const result = await putStream(
      http as never,
      's.bin',
      streamOf([new Uint8Array([1])]),
      { contentLength: 1 },
    );
    expect(result.pathname).toBe('s.bin');
    expect(http.put).toHaveBeenCalledTimes(1);
  });

  it('switches to multipart above threshold', async () => {
    const http = {
      put: vi.fn().mockImplementation((_p: string, o?: { body?: unknown }) => {
        if (o?.body && typeof o.body === 'object' && 'parts' in (o.body as object)) {
          return Promise.resolve({ url: 'done', pathname: 'big.bin' });
        }
        return Promise.resolve({ partNumber: 1, etag: 'e' });
      }),
      post: vi
        .fn()
        .mockResolvedValueOnce({ uploadId: 'u1', pathname: 'big.bin' })
        .mockResolvedValueOnce({ url: 'done', pathname: 'big.bin' }),
      get: vi.fn(),
      delete: vi.fn(),
      requestRaw: vi.fn(),
      request: vi.fn(),
      url: (p: string) => p,
    };
    // contentLength above threshold forces multipart path
    const result = await putStream(
      http as never,
      'big.bin',
      streamOf([new Uint8Array(100)]),
      { contentLength: 6 * 1024 * 1024, partSizeBytes: 50 },
    );
    expect(result.pathname).toBe('big.bin');
    expect(http.post).toHaveBeenCalledTimes(2); // initiate + complete
  });
});
