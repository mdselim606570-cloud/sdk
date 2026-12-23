# @khulnasoft/headers

Per-request header context via AsyncLocalStorage: IP, geolocation, and
arbitrary headers available anywhere in the async call tree.

## Usage

```ts
import { withHeaders, getHeader, ipAddress, geolocation } from '@khulnasoft/headers';

await withHeaders(
  { headers: req.headers, ipAddress: '1.2.3.4', geo: { country: 'US' } },
  async () => {
    console.log(getHeader('authorization'), ipAddress(), geolocation());
  },
);
```
