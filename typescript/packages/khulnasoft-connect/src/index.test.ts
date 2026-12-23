import { describe, expect, it, vi } from 'vitest';

import { ConnectClient } from './index.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('ConnectClient', () => {
  it('lists and registers servers', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ servers: [{ id: 's1', name: 'fs' }] }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 's2', name: 'db' }), { status: 200 }),
      );
    const client = new ConnectClient({ fetchImpl });
    expect(await client.listServers()).toHaveLength(1);
    const created = await client.registerServer({ name: 'db' });
    expect(created.id).toBe('s2');
  });
});
