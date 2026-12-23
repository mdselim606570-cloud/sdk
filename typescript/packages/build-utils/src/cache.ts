import { minimatch } from 'minimatch';

/**
 * Default glob covering dependency caches that should be persisted between
 * builds (mirrors Vercel's `defaultCachePathGlob`).
 */
export const defaultCachePathGlob = '**/{node_modules,.yarn/cache}/**';

/**
 * Whether `path` matches the cache glob (default
 * {@link defaultCachePathGlob}). Paths are matched with `minimatch`;
 * leading `./` is ignored.
 */
export function isCacheablePath(
  path: string,
  glob: string = defaultCachePathGlob,
): boolean {
  const normalized = path.replace(/^\.\//, '');
  return minimatch(normalized, glob, { dot: true });
}
