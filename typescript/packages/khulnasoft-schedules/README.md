# @khulnasoft/schedules

Schedules service client for cron and one-shot schedules.

## Usage

```ts
import { getSchedulesService } from '@khulnasoft/schedules';

const schedules = getSchedulesService({ token: process.env.KHULNASOFT_TOKEN });
await schedules.create({ schedule: '0 9 * * *', payload: { job: 'daily' } });
await schedules.pause('sch_123');
```
