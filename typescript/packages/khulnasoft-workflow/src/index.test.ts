import { describe, expect, it, vi } from 'vitest';

import { WorkflowClient } from './index.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('WorkflowClient', () => {
  it('starts a run and fetches status', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 'r1', status: 'queued' }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 'r1', status: 'completed' }),
          { status: 200 },
        ),
      );
    const wf = new WorkflowClient({ fetchImpl });
    const run = await wf.start({ workflowId: 'w1' });
    expect(run.status).toBe('queued');
    expect((await wf.getRun('r1')).status).toBe('completed');
  });
});
