import { lstat, readlink, stat } from 'node:fs/promises';
import { Readable } from 'node:stream';

/** Whether `path` exists and is a directory. */
export async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/** Whether `path` exists and is a regular file. */
export async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

/** Whether `path` is a symbolic link (dangling links count). */
export async function isSymbolicLink(path: string): Promise<boolean> {
  try {
    return (await lstat(path)).isSymbolicLink();
  } catch {
    return false;
  }
}

/** Resolve a symbolic link's target. Throws when `path` is not a link. */
export async function readLink(path: string): Promise<string> {
  return readlink(path);
}

/** Buffer an entire readable stream into memory. */
export async function streamToBuffer(
  stream: NodeJS.ReadableStream,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  await new Promise<void>((resolve, reject) => {
    stream.on('data', (chunk: Buffer | Uint8Array | string) =>
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
    );
    stream.on('error', reject);
    stream.on('end', resolve);
  });
  return Buffer.concat(chunks);
}

/** Iterate a readable stream chunk-by-chunk. */
export async function* iterateStream(
  stream: NodeJS.ReadableStream,
): AsyncGenerator<Buffer> {
  const readable = stream instanceof Readable ? stream : Readable.from(stream);
  for await (const chunk of readable) {
    yield Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
  }
}
