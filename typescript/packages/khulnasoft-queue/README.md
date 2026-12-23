# @khulnasoft/queue

Queue service client: send, receive, ack, and nack messages.

## Usage

```ts
import { getQueueService } from '@khulnasoft/queue';

const queue = getQueueService({ token: process.env.KHULNASOFT_TOKEN });
await queue.send({ job: 'render' }, { topic: 'jobs' });
const messages = await queue.receive({ topic: 'jobs', max: 10 });
await queue.ack(messages[0].id);
```
