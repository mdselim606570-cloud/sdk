# @khulnasoft/context

Request context helpers: environment access and header lookups.

## Usage

```ts
import { getEnv, envVar, contextValue } from '@khulnasoft/context';
import { withHeaders } from '@khulnasoft/headers';

await withHeaders({ headers: req.headers }, async () => {
  const tenant = contextValue('x-tenant');
});
```
