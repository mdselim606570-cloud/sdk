import { describe, expect, it, vi } from 'vitest';

import { createProjectsClient, ProjectsClient } from './index.js';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status });
}

const fetchImpl = vi.fn() as unknown as typeof fetch;

function client() {
  return new ProjectsClient({ fetchImpl });
}

describe('ProjectsClient', () => {
  it('lists projects', async () => {
    (fetchImpl as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
      jsonResponse(200, { projects: [{ id: 'p1', name: 'app' }] }),
    );
    const projects = await client().list();
    expect(projects).toEqual([{ id: 'p1', name: 'app' }]);
  });

  it('creates and deletes projects', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy.mockResolvedValueOnce(jsonResponse(200, { id: 'p2', name: 'new' }));
    const created = await client().create({ name: 'new' });
    expect(created.id).toBe('p2');

    spy.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(client().delete('p2')).resolves.toBeUndefined();
  });

  it('encodes project ids in paths', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy.mockResolvedValueOnce(jsonResponse(200, { id: 'a/b', name: 'x' }));
    await client().get('a/b');
    expect(spy.mock.calls[0]![0]).toContain('/v1/projects/a%2Fb');
  });
});
