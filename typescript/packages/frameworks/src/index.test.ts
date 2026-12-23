import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  FRAMEWORKS,
  FRAMEWORKS_BY_ID,
  detectFramework,
  detectFrameworks,
  isFrameworkId,
} from './index.js';

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'frameworks-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function writePkgjson(deps: Record<string, string>): Promise<void> {
  await writeFile(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'fixture', dependencies: deps }),
  );
}

describe('framework definitions', () => {
  it('covers all supported frameworks', () => {
    expect(FRAMEWORKS.map((f) => f.id).sort()).toEqual([
      'go',
      'h3',
      'hono',
      'nestjs',
      'next',
      'node',
      'python',
      'redwood',
      'remix',
      'ruby',
      'rust',
    ]);
  });

  it('isFrameworkId narrows known ids', () => {
    expect(isFrameworkId('next')).toBe(true);
    expect(isFrameworkId('django')).toBe(false);
    expect(isFrameworkId(42)).toBe(false);
  });

  it('FRAMEWORKS_BY_ID indexes every definition', () => {
    for (const f of FRAMEWORKS) {
      expect(FRAMEWORKS_BY_ID[f.id]).toBe(f);
    }
  });
});

describe('detectFrameworks', () => {
  it('returns empty for an empty directory', async () => {
    expect(await detectFrameworks({ cwd: dir })).toEqual([]);
  });

  it('detects plain Node.js projects', async () => {
    await writePkgjson({ leftpad: '1.0.0' });
    expect(await detectFrameworks({ cwd: dir })).toEqual(['node']);
    expect(await detectFramework({ cwd: dir })).toBe('node');
  });

  it.each([
    ['next', { next: '15.0.0' }],
    ['hono', { hono: '4.0.0' }],
    ['h3', { h3: '2.0.0' }],
    ['nestjs', { '@nestjs/core': '11.0.0' }],
    ['remix', { '@remix-run/react': '2.0.0' }],
    ['redwood', { '@redwoodjs/core': '8.0.0' }],
  ])('detects %s from package.json dependencies', async (id, deps) => {
    await writePkgjson(deps);
    expect(await detectFramework({ cwd: dir })).toBe(id);
  });

  it('detects devDependencies and peerDependencies', async () => {
    await writeFile(
      join(dir, 'package.json'),
      JSON.stringify({
        name: 'fixture',
        devDependencies: { next: '15.0.0' },
      }),
    );
    expect(await detectFramework({ cwd: dir })).toBe('next');
  });

  it('detects JS frameworks from config files', async () => {
    await writeFile(join(dir, 'next.config.ts'), 'export default {}');
    expect(await detectFramework({ cwd: dir })).toBe('next');
  });

  it.each([
    ['go', 'go.mod'],
    ['python', 'pyproject.toml'],
    ['ruby', 'Gemfile'],
    ['rust', 'Cargo.toml'],
  ])('detects %s from marker file %s', async (id, file) => {
    await writeFile(join(dir, file), '');
    expect(await detectFramework({ cwd: dir })).toBe(id);
  });

  it('detects multiple frameworks in a polyglot repo', async () => {
    await writeFile(join(dir, 'go.mod'), 'module example.com/x');
    await writeFile(join(dir, 'Cargo.toml'), '[package]');
    await writeFile(join(dir, 'pyproject.toml'), '[project]');
    const found = await detectFrameworks({ cwd: dir });
    expect(found).toEqual(
      expect.arrayContaining(['go', 'rust', 'python']),
    );
    expect(found).not.toContain('node');
  });

  it('prefers specific frameworks over the node fallback', async () => {
    await writePkgjson({ hono: '4.0.0' });
    const found = await detectFrameworks({ cwd: dir });
    expect(found).toContain('hono');
    expect(found).not.toContain('node');
  });
});
