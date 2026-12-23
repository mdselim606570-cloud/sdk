# @khulnasoft/internal-core

Shared internals for KhulnaSoft TypeScript SDKs: HTTP client, errors,
service options, durations, and region resolution. Private workspace package.

## Usage

```ts
import { KhulnasoftClient, resolveRegion, CURRENT_REGION } from '@khulnasoft/internal-core';

const client = new KhulnasoftClient({ token: process.env.KHULNASOFT_TOKEN });
const project = await client.get('/v1/projects/123');
```

`KhulnasoftClient` supports auth headers, request timeouts, query params,
JSON helpers (`get`/`post`/`put`/`patch`/`delete`), raw responses
(`requestRaw`), and exponential-backoff retries.
