/** Explicit opt-in to the current KhulnaSoft Function's region. */

/** Marker for "use the current function's region when available". */
export const CURRENT_REGION = Symbol('khulnasoft.currentRegion');

export type RegionInput = string | typeof CURRENT_REGION | null | undefined;

export type ResolvedRegion = string & { readonly __brand: 'ResolvedRegion' };

function brand(value: string): ResolvedRegion {
  return value as ResolvedRegion;
}

/**
 * Select and resolve public region inputs before passing them to a service.
 * `CURRENT_REGION` resolves to `KHULNASOFT_REGION`; explicit strings pass
 * through; `null`/`undefined` fall back to `fallback`.
 */
export function resolveRegion(
  region: RegionInput,
  options?: { fallback?: RegionInput; env?: NodeJS.ProcessEnv },
): ResolvedRegion | null {
  let resolved = region ?? options?.fallback ?? null;
  if (resolved === CURRENT_REGION) {
    const env = options?.env ?? process.env;
    resolved = env.KHULNASOFT_REGION ?? null;
  }
  return resolved === null ? null : brand(resolved);
}
