import { describe, expect, it } from 'vitest';

import {
  detectPlatform,
  fileExists,
  loadNative,
} from './index.js';

describe('detectPlatform', () => {
  it('returns platform, arch and platformArch tag', () => {
    const info = detectPlatform();
    expect(info.platform).toBe(process.platform);
    expect(info.arch).toBe(process.arch);
    expect(info.platformArch).toBe(`${process.platform}-${process.arch}`);
  });
});

describe('loadNative', () => {
  it('falls back when no candidate loads', () => {
    const value = loadNative<{ ok: boolean }>(
      { packageName: 'definitely-not-installed-xyz' },
      { fallback: () => ({ ok: true }) },
    );
    expect(value.ok).toBe(true);
  });

  it('throws when no fallback provided', () => {
    expect(() =>
      loadNative({ packageName: 'definitely-not-installed-xyz' }),
    ).toThrow(/Native binding not found/);
  });

  it('loads an installed package (node:fs as candidate)', () => {
    const mod = loadNative<typeof import('node:fs')>(
      { packageName: 'node:fs', exportName: 'readFileSync' },
      { candidates: ['node:fs'] },
    );
    expect(typeof mod).toBe('function');
  });
});

describe('fileExists', () => {
  it('detects existing and missing paths', () => {
    expect(fileExists(process.cwd())).toBe(true);
    expect(fileExists('/nonexistent/path/xyz')).toBe(false);
  });
});
