import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

import type { BlobObject } from './index.js';

/** Result of initiating a multipart upload. */
export interface MultipartUploadInit {
  /** Server-issued upload id. */
  uploadId: string;
  /** Blob pathname being uploaded. */
  pathname: string;
}

export interface UploadedPart {
  partNumber: number;
  etag: string;
  size?: number;
}

/**
 * S3-style multipart upload session. Parts are uploaded individually, then
 * `complete()` assembles them; `abort()` discards the upload.
 */
export class MultipartUpload {
  private readonly http: KhulnasoftClient;
  private readonly pathname: string;
  private readonly uploadId: string;
  private readonly parts = new Map<number, UploadedPart>();
  private completed = false;
  private aborted = false;

  private constructor(
    http: KhulnasoftClient,
    init: MultipartUploadInit,
  ) {
    this.http = http;
    this.pathname = init.pathname;
    this.uploadId = init.uploadId;
  }

  static async create(
    http: KhulnasoftClient,
    pathname: string,
    contentType?: string,
  ): Promise<MultipartUpload> {
    const headers: Record<string, string> = {};
    if (contentType !== undefined) headers['content-type'] = contentType;
    const init = await http.post<MultipartUploadInit>(
      `/v1/blob/${encodeURIComponent(pathname)}/multipart`,
      {
        headers: { ...headers, 'x-amz-meta-initiated': 'true' },
        body: JSON.stringify({ contentType }),
      },
    );
    return new MultipartUpload(http, init);
  }

  get id(): string {
    return this.uploadId;
  }

  get partCount(): number {
    return this.parts.size;
  }

  private assertActive(): void {
    if (this.completed) throw new Error('multipart upload already completed');
    if (this.aborted) throw new Error('multipart upload already aborted');
  }

  /** Upload a single part (1-based part number, min 5MiB except last). */
  async uploadPart(
    partNumber: number,
    body: RequestInit['body'],
    contentType?: string,
  ): Promise<UploadedPart> {
    this.assertActive();
    if (!Number.isInteger(partNumber) || partNumber < 1) {
      throw new RangeError('partNumber must be a positive integer');
    }
    const headers: Record<string, string> = {};
    if (contentType !== undefined) headers['content-type'] = contentType;
    const part = await this.http.put<UploadedPart>(
      `/v1/blob/${encodeURIComponent(this.pathname)}/multipart/${this.uploadId}/part/${partNumber}`,
      { headers, body },
    );
    const stored: UploadedPart = {
      partNumber,
      etag: part.etag,
      ...(part.size !== undefined ? { size: part.size } : {}),
    };
    this.parts.set(partNumber, stored);
    return stored;
  }

  /** List uploaded parts (server state). */
  async listParts(): Promise<UploadedPart[]> {
    const res = await this.http.get<{ parts: UploadedPart[] }>(
      `/v1/blob/${encodeURIComponent(this.pathname)}/multipart/${this.uploadId}/parts`,
    );
    return res.parts;
  }

  /** Finalize the upload; returns the resulting blob object. */
  async complete(): Promise<BlobObject> {
    this.assertActive();
    const ordered = [...this.parts.values()].sort(
      (a, b) => a.partNumber - b.partNumber,
    );
    const result = await this.http.post<BlobObject>(
      `/v1/blob/${encodeURIComponent(this.pathname)}/multipart/${this.uploadId}/complete`,
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ parts: ordered }),
      },
    );
    this.completed = true;
    return result;
  }

  /** Abort and discard all uploaded parts. */
  async abort(): Promise<void> {
    this.assertActive();
    await this.http.delete(
      `/v1/blob/${encodeURIComponent(this.pathname)}/multipart/${this.uploadId}`,
    );
    this.aborted = true;
    this.parts.clear();
  }
}

/** Threshold above which `putStream` uses multipart (5 MiB, S3 minimum). */
export const MULTIPART_THRESHOLD_BYTES = 5 * 1024 * 1024;
/** Default part size for streamed multipart uploads. */
export const MULTIPART_PART_SIZE_BYTES = 8 * 1024 * 1024;

/**
 * Upload a `ReadableStream` body, switching to multipart when the declared
 * or observed size exceeds `thresholdBytes`.
 */
export async function putStream(
  http: KhulnasoftClient,
  pathname: string,
  stream: ReadableStream<Uint8Array>,
  options: {
    contentType?: string;
    contentLength?: number;
    thresholdBytes?: number;
    partSizeBytes?: number;
  } = {},
): Promise<BlobObject> {
  const threshold = options.thresholdBytes ?? MULTIPART_THRESHOLD_BYTES;
  const partSize = options.partSizeBytes ?? MULTIPART_PART_SIZE_BYTES;

  if (
    options.contentLength !== undefined &&
    options.contentLength > threshold
  ) {
    return uploadStreamMultipart(http, pathname, stream, options, partSize);
  }

  // Unknown/small size: single PUT; the service may elect multipart internally.
  const headers: Record<string, string> = {};
  if (options.contentType !== undefined) {
    headers['content-type'] = options.contentType;
  }
  if (options.contentLength !== undefined) {
    headers['content-length'] = String(options.contentLength);
  }
  return http.put<BlobObject>(
    `/v1/blob/${encodeURIComponent(pathname)}`,
    { headers, body: stream },
  );
}

async function uploadStreamMultipart(
  http: KhulnasoftClient,
  pathname: string,
  stream: ReadableStream<Uint8Array>,
  options: { contentType?: string },
  partSize: number,
): Promise<BlobObject> {
  const upload = await MultipartUpload.create(http, pathname, options.contentType);
  const reader = stream.getReader();
  let partNumber = 0;
  let buffer = new Uint8Array(new ArrayBuffer(0));
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer = concatBytes(buffer, value);
      while (buffer.byteLength >= partSize) {
        const slice = buffer.subarray(0, partSize);
        buffer = buffer.slice(partSize);
        partNumber += 1;
        await upload.uploadPart(partNumber, slice.slice().buffer as ArrayBuffer);
      }
    }
    if (buffer.byteLength > 0 || partNumber === 0) {
      partNumber += 1;
      await upload.uploadPart(partNumber, buffer.slice().buffer as ArrayBuffer);
    }
    return await upload.complete();
  } catch (err) {
    await upload.abort().catch(() => {});
    throw err;
  } finally {
    reader.releaseLock();
  }
}

function concatBytes(a: Uint8Array, b: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(a.byteLength + b.byteLength));
  out.set(a, 0);
  out.set(b, a.byteLength);
  return out;
}
