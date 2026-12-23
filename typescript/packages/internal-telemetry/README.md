# @khulnasoft/internal-telemetry

Batched telemetry for KhulnaSoft TypeScript SDKs. Private workspace package.

## Usage

```ts
import { track, telemetry, TelemetryClient } from '@khulnasoft/internal-telemetry';

track('blob_put', { size_bytes: 1024 });

const fn = telemetry('cache_get', async (key: string) => get(key));
```

Events are batched and POSTed to the telemetry bridge; set
`KHULNASOFT_TELEMETRY_DISABLED=1` to opt out. Flush failures never throw.
