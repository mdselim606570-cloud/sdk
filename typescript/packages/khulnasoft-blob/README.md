# @khulnasoft/blob

Blob object storage client.

## Usage

```ts
import { getBlobService } from '@khulnasoft/blob';

const blob = getBlobService({ token: process.env.KHULNASOFT_TOKEN });

await blob.putJson('config/app.json', { theme: 'dark' });
const data = await blob.getJson('config/app.json');
for await (const item of blob.iterate({ prefix: 'config/' })) {
  console.log(item.pathname);
}
```
