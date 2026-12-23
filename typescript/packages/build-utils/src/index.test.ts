import { createHash } from 'node:crypto';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  FileBlob,
  FileFsRef,
  FileRef,
  cloneEnv,
  createDebug,
  defaultCachePathGlob,
  getEnv,
  getEnvAsUrlOrThrow,
  isCacheablePath,
  isDirectory,
  isEdgeFunctionOutput,
  isFile,
  isLambdaOutput,
  isSymbolicLink,
  streamToBuffer,
  type BuildOutput,
} from './index.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'build-utils-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
  delete process.env.DEBUG;
  delete process.env.TEST_BU_SECRET;
});

describe('FileFsRef', () => {
  it('reads mode and size from disk', async () => {
    const file = join(dir, 'hello.txt');
    await writeFile(file, 'hello');
    const ref = await FileFsRef.fromFsPath({ fsPath: file });
    expect(ref.type).toBe('FileFsRef');
    expect(ref.size).toBe(5);
    expect(ref.mode).toBeGreaterThan(0);
  });

  it('reads contents and computes a sha1 digest', async () => {
    const file = join(dir, 'data.bin');
    await writeFile(file, 'payload');
    const ref = await FileFsRef.fromFsPath({ fsPath: file });
    expect((await ref.toBuffer()).toString()).toBe('payload');
    const expected = createHash('sha1').update('payload').digest('hex');
    expect(await ref.digest()).toBe(expected);
  });
});

describe('FileBlob', () => {
  it('wraps string and buffer data', () => {
    expect(new FileBlob({ data: 'abc' }).toBuffer().toString()).toBe('abc');
    expect(new FileBlob({ data: Buffer.from([1, 2]) }).data).toEqual(
      Buffer.from([1, 2]),
    );
  });

  it('buffers a stream', async () => {
    const blob = await FileBlob.fromStream({
      stream: Readable.from(['a', 'b', 'c']),
    });
    expect(blob.toBuffer().toString()).toBe('abc');
    expect(blob.type).toBe('FileBlob');
  });

  it('produces a stream and digest', async () => {
    const blob = new FileBlob({ data: 'xyz' });
    const chunks: Buffer[] = [];
    for await (const chunk of blob.toStream()) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe('xyz');
    expect(blob.digest()).toBe(
      createHash('sha1').update('xyz').digest('hex'),
    );
  });
});

describe('FileRef', () => {
  it('stores digest, mode and content type', () => {
    const ref = new FileRef({
      digest: 'abc123',
      contentType: 'text/plain',
      mode: 0o100755,
    });
    expect(ref.type).toBe('FileRef');
    expect(ref.digest).toBe('abc123');
    expect(ref.mode).toBe(0o100755);
    expect(ref.contentType).toBe('text/plain');
    expect(ref.mutable).toBe(false);
  });
});

describe('cache path matching', () => {
  it('matches dependency cache paths', () => {
    expect(isCacheablePath('node_modules/foo/index.js')).toBe(true);
    expect(isCacheablePath('packages/app/node_modules/x')).toBe(true);
    expect(isCacheablePath('.yarn/cache/pkg.zip')).toBe(true);
    expect(isCacheablePath('./node_modules/foo')).toBe(true);
  });

  it('rejects non-cache paths', () => {
    expect(isCacheablePath('src/index.ts')).toBe(false);
    expect(isCacheablePath('my_node_modules/file')).toBe(false);
  });

  it('supports custom globs', () => {
    expect(isCacheablePath('dist/out.js', 'dist/**')).toBe(true);
    expect(defaultCachePathGlob).toContain('node_modules');
  });
});

describe('env helpers', () => {
  it('cloneEnv copies without aliasing', () => {
    const env = { A: '1' };
    const clone = cloneEnv(env);
    expect(clone).toEqual(env);
    expect(clone).not.toBe(env);
  });

  it('getEnv returns undefined for missing or empty vars', () => {
    expect(getEnv('TEST_BU_SECRET')).toBeUndefined();
    process.env.TEST_BU_SECRET = '';
    expect(getEnv('TEST_BU_SECRET')).toBeUndefined();
    process.env.TEST_BU_SECRET = 's3cr3t';
    expect(getEnv('TEST_BU_SECRET')).toBe('s3cr3t');
  });

  it('getEnvAsUrlOrThrow parses URLs', () => {
    process.env.TEST_BU_SECRET = 'https://example.com/x';
    expect(getEnvAsUrlOrThrow('TEST_BU_SECRET').hostname).toBe('example.com');
    expect(() => getEnvAsUrlOrThrow('TEST_BU_MISSING')).toThrow(
      /TEST_BU_MISSING/,
    );
  });
});

describe('createDebug', () => {
  it('writes to stderr only when DEBUG matches', () => {
    const debug = createDebug('build-utils:test');
    debug('hidden %s', 'message');
    process.env.DEBUG = 'build-utils:*';
    const enabled = createDebug('build-utils:test');
    // Smoke: enabled logger does not throw; output goes to stderr.
    expect(() => enabled('visible')).not.toThrow();
  });
});

describe('fs-utils', () => {
  it('detects directories, files and symlinks', async () => {
    const sub = join(dir, 'sub');
    const { mkdir } = await import('node:fs/promises');
    await mkdir(sub);
    const file = join(dir, 'f.txt');
    await writeFile(file, 'x');
    const link = join(dir, 'link');
    await symlink(file, link);

    expect(await isDirectory(sub)).toBe(true);
    expect(await isDirectory(file)).toBe(false);
    expect(await isFile(file)).toBe(true);
    expect(await isFile(sub)).toBe(false);
    expect(await isSymbolicLink(link)).toBe(true);
    expect(await isSymbolicLink(file)).toBe(false);
  });

  it('streamToBuffer concatenates chunks', async () => {
    const buf = await streamToBuffer(Readable.from(['he', 'llo']));
    expect(buf.toString()).toBe('hello');
  });
});

describe('build output types', () => {
  const lambda: BuildOutput = {
    type: 'lambda',
    value: { runtime: 'nodejs22.x', handler: 'index.handler' },
  };
  const edge: BuildOutput = {
    type: 'edge-function',
    value: { files: {}, matcher: '/api/(.*)' },
  };

  it('narrows output types', () => {
    expect(isLambdaOutput(lambda)).toBe(true);
    expect(isEdgeFunctionOutput(lambda)).toBe(false);
    expect(isEdgeFunctionOutput(edge)).toBe(true);
    expect(isLambdaOutput(edge)).toBe(false);
  });
});
