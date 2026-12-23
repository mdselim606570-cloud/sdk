import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import {
  FRAMEWORKS,
  type FrameworkDefinition,
  type FrameworkId,
} from './frameworks.js';

export interface DetectOptions {
  /** Directory to scan. Defaults to `process.cwd()`. */
  readonly cwd?: string;
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

async function readPackageJson(
  cwd: string,
): Promise<PackageJson | null> {
  try {
    const raw = await readFile(join(cwd, 'package.json'), 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    return parsed as PackageJson;
  } catch {
    return null;
  }
}

function packageMatches(
  pkg: PackageJson | null,
  names: readonly string[],
): boolean {
  if (pkg === null) return false;
  const all = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
  };
  return names.some((name) => name in all);
}

async function matchesFramework(
  framework: FrameworkDefinition,
  cwd: string,
  pkg: PackageJson | null,
): Promise<boolean> {
  if (packageMatches(pkg, framework.packages)) return true;
  for (const file of framework.markerFiles) {
    if (await pathExists(join(cwd, file))) return true;
  }
  return false;
}

/**
 * Detect every supported framework present in `cwd`.
 *
 * JS frameworks are detected via `package.json` dependencies and config
 * files; Go, Python, Ruby and Rust via their marker files; plain Node.js
 * projects (a `package.json` with no other framework) report `'node'`.
 */
export async function detectFrameworks(
  options: DetectOptions = {},
): Promise<FrameworkId[]> {
  const cwd = options.cwd ?? process.cwd();
  const pkg = await readPackageJson(cwd);

  const found: FrameworkId[] = [];
  for (const framework of FRAMEWORKS) {
    // 'node' is the baseline fallback: only report it when nothing more
    // specific matched.
    if (framework.id === 'node') continue;
    if (await matchesFramework(framework, cwd, pkg)) {
      found.push(framework.id);
    }
  }
  if (found.length === 0 && pkg !== null) found.push('node');
  return found;
}

/**
 * Detect the primary framework in `cwd`, or `null` when nothing is found.
 *
 * When several frameworks match, the first in {@link FRAMEWORKS} order wins
 * (specific frameworks are listed before the `node` fallback).
 */
export async function detectFramework(
  options: DetectOptions = {},
): Promise<FrameworkId | null> {
  const found = await detectFrameworks(options);
  return found[0] ?? null;
}
