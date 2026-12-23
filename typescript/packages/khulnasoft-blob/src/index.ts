import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

import {
  MultipartUpload,
  putStream as putStreamImpl,
} from './multipart.js';

export interface BlobObject {
  url: string;
  pathname: string;
  contentType?: string;
  size?: number;
  uploadedAt?: string;
}

export interface PutBlobOptions {
  /** MIME content type. */
  contentType?: string;
  /** Access level hint ('public' | 'private'). */
  access?: 'public' | 'private';
  /** Multipart upload threshold hint. */
  multipart?: boolean;
}

export interface ListBlobsOptions {
  /** Prefix filter for pathnames. */
  prefix?: string;
  /** Pagination cursor. */
  cursor?: string;
  /** Max items per page. */
  limit?: number;
}

export interface ListBlobsResult {
  blobs: BlobObject[];
  cursor?: string;
}

export type BlobClientOptions = ClientOptions;

/** Blob object-storage client. */
export class BlobClient {
  private readonly http: KhulnasoftClient;

  constructor(options: BlobClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  /** Upload a blob; accepts string, bytes, or a ReadableStream body. */
  async put(
    pathname: string,
    body: RequestInit['body'],
    options: PutBlobOptions = {},
  ): Promise<BlobObject> {
    const headers: Record<string, string> = {};
    if (options.contentType !== undefined) {
      headers['content-type'] = options.contentType;
    }
    return this.http.put<BlobObject>(
      `/v1/blob/${encodeURIComponent(pathname)}`,
      { headers, body },
    );
  }

  /** Convenience: upload a UTF-8 string. */
  putText(pathname: string, text: string, options?: PutBlobOptions) {
    return this.put(pathname, text, {
      ...options,
      contentType: options?.contentType ?? 'text/plain',
    });
  }

  /** Convenience: upload JSON. */
  putJson(pathname: string, value: unknown, options?: PutBlobOptions) {
    return this.put(pathname, JSON.stringify(value), {
      ...options,
      contentType: options?.contentType ?? 'application/json',
    });
  }

  /** Download a blob as a WHATWG `Response` for streaming. */
  async get(pathname: string): Promise<Response> {
    return this.http.requestRaw(
      `/v1/blob/${encodeURIComponent(pathname)}`,
      { method: 'GET' },
    );
  }

  /** Download and parse JSON. */
  async getJson<T = unknown>(pathname: string): Promise<T> {
    return this.http.get<T>(`/v1/blob/${encodeURIComponent(pathname)}`);
  }

  async delete(pathname: string): Promise<void> {
    await this.http.delete(
      `/v1/blob/${encodeURIComponent(pathname)}`,
    );
  }

  async list(options: ListBlobsOptions = {}): Promise<ListBlobsResult> {
    const query: Record<string, string | number | undefined> = {};
    if (options.prefix !== undefined) query.prefix = options.prefix;
    if (options.cursor !== undefined) query.cursor = options.cursor;
    if (options.limit !== undefined) query.limit = options.limit;
    return this.http.get<ListBlobsResult>('/v1/blob', { query });
  }

  /** Start a multipart upload session for large objects. */
  createMultipartUpload(
    pathname: string,
    contentType?: string,
  ): Promise<MultipartUpload> {
    return MultipartUpload.create(this.http, pathname, contentType);
  }

  /** Upload a ReadableStream, using multipart above the size threshold. */
  putStream(
    pathname: string,
    stream: ReadableStream<Uint8Array>,
    options: {
      contentType?: string;
      contentLength?: number;
      thresholdBytes?: number;
      partSizeBytes?: number;
    } = {},
  ): Promise<BlobObject> {
    return putStreamImpl(this.http, pathname, stream, options);
  }

  /** Iterate all blobs, following cursors. */
  async *iterate(options: ListBlobsOptions = {}): AsyncGenerator<BlobObject> {
    let cursor = options.cursor;
    do {
      const pageOptions: ListBlobsOptions = { ...options };
      if (cursor !== undefined) pageOptions.cursor = cursor;
      const page = await this.list(pageOptions);
      for (const blob of page.blobs) yield blob;
      cursor = page.cursor;
    } while (cursor !== undefined);
  }
}

/** Factory mirroring the Python `get_blob_service` API. */
export function getBlobService(options?: BlobClientOptions): BlobClient {
  return new BlobClient(options);
}

export {
  MULTIPART_PART_SIZE_BYTES,
  MULTIPART_THRESHOLD_BYTES,
  MultipartUpload,
  putStream,
} from './multipart.js';
export type {
  MultipartUploadInit,
  UploadedPart,
} from './multipart.js';
