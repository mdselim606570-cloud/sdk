import { describe, expect, it, vi } from 'vitest';

import { DrivesClient } from './index.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('DrivesClient', () => {
  it('lists drives', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy.mockResolvedValueOnce(
      new Response(JSON.stringify({ drives: [{ id: 'd1', name: 'docs' }] }), {
        status: 200,
      }),
    );
    const client = new DrivesClient({ fetchImpl });
    expect((await client.listDrives())[0]!.id).toBe('d1');
  });

  it('scopes file ops to driveId', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy.mockResolvedValue(
      new Response(JSON.stringify({ files: [] }), { status: 200 }),
    );
    const client = new DrivesClient({ fetchImpl, driveId: 'drv 1' });
    await client.listFiles('/docs');
    expect(spy.mock.calls[0]![0]).toContain('/v1/drives/drv%201/files');
  });
});
