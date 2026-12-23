import { describe, expect, it } from 'vitest';

import { getCache, invalidateByTag, MemoryRuntimeCache } from './index.js';

describe('MemoryRuntimeCache', () => {
  it('sets, gets and deletes keys', async () => {
    const cache = new MemoryRuntimeCache();
    await cache.set('k', { v: 1 });
    expect(await cache.get<{ v: number }>('k')).toEqual({ v: 1 });
    await cache.delete('k');
    expect(await cache.get('k')).toBeUndefined();
  });

  it('expires entries by ttl', async () => {
    const cache = new MemoryRuntimeCache();
    await cache.set('k', 1, { ttlSeconds: -1 });
    expect(await cache.get('k')).toBeUndefined();
  });

  it('invalidates by tag', async () => {
    const cache = new MemoryRuntimeCache();
    await cache.set('a', 1, { tags: ['users'] });
    await cache.set('b', 2, { tags: ['posts'] });
    await cache.set('c', 3, { tags: ['users', 'posts'] });
    expect(await cache.invalidateByTag('users')).toBe(2);
    expect(await cache.get('a')).toBeUndefined();
    expect(await cache.get('b')).toBe(2);
    expect(await cache.get('c')).toBeUndefined();
  });
});

describe('default cache', () => {
  it('getCache returns shared instance and invalidateByTag works', async () => {
    const cache = getCache();
    await cache.set('shared', 1, { tags: ['t'] });
    expect(await invalidateByTag(['t'])).toBe(1);
  });
});
