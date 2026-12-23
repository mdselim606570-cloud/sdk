# @khulnasoft/sandbox

Sandbox service client for ephemeral execution environments.

## Usage

```ts
import { getSandboxService } from '@khulnasoft/sandbox';

const sandbox = getSandboxService({ token: process.env.KHULNASOFT_TOKEN });
const sb = await sandbox.create({ runtime: 'node22' });
const result = await sandbox.run(sb.id, 'node', ['-e', 'console.log(1)']);
await sandbox.destroy(sb.id);
```
