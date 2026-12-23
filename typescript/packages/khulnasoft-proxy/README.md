# @khulnasoft/proxy

Framework-agnostic HTTP proxy primitives.

## Usage

```ts
import { createProxy } from '@khulnasoft/proxy';

const proxy = createProxy(async (req) => {
  const upstream = await fetch('https://api.example.com' + new URL(req.url).pathname);
  return { status: upstream.status, body: await upstream.json() };
});

const response = await proxy.handle(request);
```
