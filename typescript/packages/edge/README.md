# @typescript/edge

Edge-runtime request helpers using Web APIs only (no Node builtins).

## Usage

```ts
import { ipAddress, geolocation, waitUntil, getRequestInfo } from '@typescript/edge';

export default {
  async fetch(request: Request, ctx: ExecutionContext) {
    const { ip, geo } = getRequestInfo(request);
    waitUntil(logAccess(ip, geo), ctx);
    return new Response('ok');
  },
};
```
