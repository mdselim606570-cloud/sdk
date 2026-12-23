# @khulnasoft/cron

Cron expression parsing and in-process scheduling.

## Usage

```ts
import { parseCron, nextRunAfter, cron } from '@khulnasoft/cron';

const parsed = parseCron('*/15 9-17 * * 1-5');
const next = nextRunAfter('0 9 * * *');

const tab = cron();
const handle = tab.schedule('0 9 * * *', () => console.log('daily'));
handle.cancel();
```
