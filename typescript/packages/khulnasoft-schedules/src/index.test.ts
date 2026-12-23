import { describe, expect, it, vi } from 'vitest';

import { SchedulesClient } from './index.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('SchedulesClient', () => {
  it('creates and lists schedules', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 'sch1', schedule: '0 * * * *' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ schedules: [{ id: 'sch1' }] }), {
          status: 200,
        }),
      );
    const client = new SchedulesClient({ fetchImpl });
    const created = await client.create({ schedule: '0 * * * *' });
    expect(created.id).toBe('sch1');
    expect(await client.list()).toHaveLength(1);
  });
});
