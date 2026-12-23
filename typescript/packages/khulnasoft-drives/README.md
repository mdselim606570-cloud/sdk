# @khulnasoft/drives

Drives persistent filesystem client.

## Usage

```ts
import { getDrivesService } from '@khulnasoft/drives';

const drives = getDrivesService({ token: process.env.KHULNASOFT_TOKEN, driveId: 'drv_123' });
const files = await drives.listFiles('/docs');
await drives.writeFile('/docs/notes.txt', 'hello', 'text/plain');
```
