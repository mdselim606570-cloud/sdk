import { describe, expect, it, vi } from 'vitest';

import { SandboxClient } from './index.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('SandboxClient', () => {
  it('creates a sandbox and runs a command', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'sb1', status: 'running' }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ exitCode: 0, stdout: 'hi', stderr: '' }),
          { status: 200 },
        ),
      );
    const sandbox = new SandboxClient({ fetchImpl });
    const created = await sandbox.create({ runtime: 'node22' });
    expect(created.id).toBe('sb1');
    const result = await sandbox.run('sb1', 'echo', ['hi']);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toBe('hi');
  });
});
