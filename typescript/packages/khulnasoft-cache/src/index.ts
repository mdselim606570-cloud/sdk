/** Runtime cache primitives shared by KhulnaSoft services. */

export interface CacheGetOptions {
  /** Bypass the cache and fetch fresh. */
  bypass?: boolean;
}

export interface CacheSetOptions {
  /** Time-to-live in seconds. */
  ttlSeconds?: number;
  /** Cache tags for invalidation. */
  tags?: string[];
}

export interface RuntimeCache {
  get<T = unknown>(key: string, options?: CacheGetOptions): Promise<T | undefined>;
  set<T = unknown>(
    key: string,
    value: T,
    options?: CacheSetOptions,
  ): Promise<void>;
  delete(key: string): Promise<void>;
  /** Delete all keys carrying any of the given tags. */
  invalidateByTag(tags: string | string[]): Promise<number>;
}

interface Entry {
  value: unknown;
  expiresAt?: number;
  tags: string[];
}

/** In-memory {@link RuntimeCache} implementation (per-process). */
export class MemoryRuntimeCache implements RuntimeCache {
  private readonly store = new Map<string, Entry>();
  private readonly tagIndex = new Map<string, Set<string>>();

  async get<T>(key: string): Promise<T | undefined> {
    const entry = this.store.get(key);
    if (entry === undefined) return undefined;
    if (entry.expiresAt !== undefined && entry.expiresAt <= Date.now()) {
      await this.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  async set<T>(
    key: string,
    value: T,
    options: CacheSetOptions = {},
  ): Promise<void> {
    const existing = this.store.get(key);
    if (existing) await this.delete(key);
    const entry: Entry = {
      value,
      tags: options.tags ?? [],
    };
    if (options.ttlSeconds !== undefined) {
      entry.expiresAt = Date.now() + options.ttlSeconds * 1000;
    }
    this.store.set(key, entry);
    for (const tag of entry.tags) {
      let keys = this.tagIndex.get(tag);
      if (!keys) {
        keys = new Set();
        this.tagIndex.set(tag, keys);
      }
      keys.add(key);
    }
  }

  async delete(key: string): Promise<void> {
    const entry = this.store.get(key);
    if (!entry) return;
    this.store.delete(key);
    for (const tag of entry.tags) {
      this.tagIndex.get(tag)?.delete(key);
    }
  }

  async invalidateByTag(tags: string | string[]): Promise<number> {
    const tagList = Array.isArray(tags) ? tags : [tags];
    const keys = new Set<string>();
    for (const tag of tagList) {
      for (const key of this.tagIndex.get(tag) ?? []) keys.add(key);
    }
    for (const key of keys) await this.delete(key);
    return keys.size;
  }
}

const defaultCache = new MemoryRuntimeCache();

/** Get the process-wide default runtime cache. */
export function getCache(): RuntimeCache {
  return defaultCache;
}

/** Invalidate cache entries by tag on the default cache. */
export async function invalidateByTag(
  tags: string | string[],
): Promise<number> {
  return defaultCache.invalidateByTag(tags);
}
