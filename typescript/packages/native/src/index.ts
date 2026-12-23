import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { platform, arch } from 'node:process';

export type Platform = NodeJS.Platform;
export type Arch = NodeJS.Architecture;

export interface NativePlatformInfo {
  platform: Platform;
  arch: Arch;
  /** npm-style platform tag, e.g. `linux-x64-gnu`, `darwin-arm64`. */
  platformArch: string;
}

/** Detect the current platform/arch for native binary resolution. */
export function detectPlatform(): NativePlatformInfo {
  const plat = platform;
  const a = arch;
  return {
    platform: plat,
    arch: a,
    platformArch: `${plat}-${a}`,
  };
}

export interface NativeBinarySpec {
  /** Package name owning the native binding, e.g. `@khulnasoft/native-foo`. */
  packageName: string;
  /** Exported symbol to load from the native module. */
  exportName?: string;
}

export interface LoadNativeOptions {
  /** Optional-deps package names to probe, in priority order. */
  candidates?: string[];
  /** Fallback factory when no native binding is found. */
  fallback?: () => unknown;
}

function requireFrom(spec: string, from: string): unknown {
  const req = createRequire(from);
  return req(spec);
}

/**
 * Resolve a native binding from optional-dependencies packages. Tries each
 * candidate package name via `createRequire`; returns the first that loads,
 * otherwise calls `fallback` (default: throw).
 */
export function loadNative<T = unknown>(
  spec: NativeBinarySpec,
  options: LoadNativeOptions = {},
  from: string = process.cwd() + '/package.json',
): T {
  const candidates =
    options.candidates ??
    [
      `${spec.packageName}-${detectPlatform().platformArch}`,
      spec.packageName,
    ];

  for (const name of candidates) {
    try {
      const mod = requireFrom(name, from) as Record<string, unknown>;
      const exportName = spec.exportName ?? 'default';
      const value = mod[exportName] ?? mod;
      if (value !== undefined) return value as T;
    } catch {
      // candidate not installed — try next
    }
  }

  if (options.fallback) return options.fallback() as T;
  throw new Error(
    `Native binding not found for ${spec.packageName} (${detectPlatform().platformArch})`,
  );
}

/** Check whether a file path exists on disk (sync helper for tests/CLI). */
export function fileExists(path: string): boolean {
  return existsSync(path);
}
