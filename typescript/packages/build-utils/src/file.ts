import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { Readable } from 'node:stream';

const DEFAULT_MODE = 0o100644;

/** Common shape of every file-like build output. */
export interface FileBase {
  readonly type: 'FileRef' | 'FileFsRef' | 'FileBlob';
  /** Unix file mode, e.g. `0o100644`. */
  readonly mode: number;
  readonly contentType: string | undefined;
}

export interface FileRefOptions {
  mode?: number;
  /** Content digest (e.g. SHA-1 hex) identifying the file's contents. */
  digest: string;
  contentType?: string | undefined;
  mutable?: boolean;
}

/**
 * A reference to file contents identified by digest, without local data.
 * Analogous to Vercel's `FileRef` (minus the upload machinery).
 */
export class FileRef implements FileBase {
  readonly type = 'FileRef' as const;
  readonly mode: number;
  readonly digest: string;
  readonly contentType: string | undefined;
  readonly mutable: boolean;

  constructor({
    mode = DEFAULT_MODE,
    digest,
    contentType,
    mutable = false,
  }: FileRefOptions) {
    this.mode = mode;
    this.digest = digest;
    this.contentType = contentType;
    this.mutable = mutable;
  }
}

export interface FileFsRefOptions {
  mode?: number;
  contentType?: string | undefined;
  /** Absolute or cwd-relative path to the file on disk. */
  fsPath: string;
  size?: number | undefined;
}

/**
 * A file backed by the filesystem. Analogous to Vercel's `FileFsRef`.
 */
export class FileFsRef implements FileBase {
  readonly type = 'FileFsRef' as const;
  readonly mode: number;
  readonly fsPath: string;
  readonly size: number | undefined;
  readonly contentType: string | undefined;

  constructor({
    mode = DEFAULT_MODE,
    contentType,
    fsPath,
    size,
  }: FileFsRefOptions) {
    this.mode = mode;
    this.contentType = contentType;
    this.fsPath = fsPath;
    this.size = size;
  }

  /** Create a `FileFsRef`, filling in `mode`/`size` from `lstat` when absent. */
  static async fromFsPath(options: FileFsRefOptions): Promise<FileFsRef> {
    let { mode, size } = options;
    if (mode === undefined || size === undefined) {
      const s = await lstat(options.fsPath);
      mode ??= s.mode;
      size ??= s.size;
    }
    return new FileFsRef({ ...options, mode, size });
  }

  /** Open the file as a readable stream. */
  async toStream(): Promise<Readable> {
    return createReadStream(this.fsPath);
  }

  /** Read the entire file into memory. */
  async toBuffer(): Promise<Buffer> {
    const { readFile } = await import('node:fs/promises');
    return readFile(this.fsPath);
  }

  /** SHA-1 hex digest of the file contents. */
  async digest(): Promise<string> {
    const hash = createHash('sha1');
    await new Promise<void>((resolve, reject) => {
      const stream = createReadStream(this.fsPath);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('error', reject);
      stream.on('end', resolve);
    });
    return hash.digest('hex');
  }
}

export interface FileBlobOptions {
  mode?: number;
  contentType?: string | undefined;
  data: string | Buffer | Uint8Array;
}

export interface FileBlobFromStreamOptions {
  mode?: number;
  contentType?: string | undefined;
  stream: NodeJS.ReadableStream;
}

/**
 * In-memory file contents. Analogous to Vercel's `FileBlob`.
 */
export class FileBlob implements FileBase {
  readonly type = 'FileBlob' as const;
  readonly mode: number;
  readonly data: Buffer;
  readonly contentType: string | undefined;

  constructor({
    mode = DEFAULT_MODE,
    contentType,
    data,
  }: FileBlobOptions) {
    this.mode = mode;
    this.contentType = contentType;
    this.data =
      typeof data === 'string'
        ? Buffer.from(data)
        : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  }

  /** Buffer a readable stream into a `FileBlob`. */
  static async fromStream({
    mode = DEFAULT_MODE,
    contentType,
    stream,
  }: FileBlobFromStreamOptions): Promise<FileBlob> {
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      stream.on('data', (chunk: Buffer | Uint8Array | string) =>
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
      );
      stream.on('error', reject);
      stream.on('end', resolve);
    });
    return new FileBlob({ mode, contentType, data: Buffer.concat(chunks) });
  }

  /** The contents as a readable stream. */
  toStream(): Readable {
    return Readable.from(this.data);
  }

  /** The contents as a buffer (no copy). */
  toBuffer(): Buffer {
    return this.data;
  }

  /** SHA-1 hex digest of the contents. */
  digest(): string {
    return createHash('sha1').update(this.data).digest('hex');
  }
}

/** Union of every supported file-like output. */
export type FileOutput = FileRef | FileFsRef | FileBlob;
