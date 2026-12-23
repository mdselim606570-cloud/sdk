# @khulnasoft/cache

Runtime cache primitives with TTL and tag-based invalidation.

## Usage

```ts
import { getCache, invalidateByTag, MemoryRuntimeCache } from '@khulnasoft/cache';

const cache = getCache();
await cache.set('user:1', user, { ttlSeconds: 300, tags: ['users'] });
const user = await cache.get('user:1');
await invalidateByTag('users');
```
