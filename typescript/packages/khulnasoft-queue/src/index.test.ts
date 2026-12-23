import { describe, expect, it, vi } from 'vitest';

import { QueueClient } from './index.js';

const fetchImpl = vi.fn() as unknown as typeof fetch;

describe('QueueClient', () => {
  it('sends and receives messages', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'm1', body: { n: 1 } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ messages: [{ id: 'm1', body: { n: 1 } }] }), {
          status: 200,
        }),
      );
    const queue = new QueueClient({ fetchImpl });
    const sent = await queue.send({ n: 1 }, { topic: 'jobs' });
    expect(sent.id).toBe('m1');
    const received = await queue.receive({ topic: 'jobs', max: 5 });
    expect(received).toHaveLength(1);
  });

  it('acks and nacks by id', async () => {
    const spy = fetchImpl as unknown as ReturnType<typeof vi.fn>;
    spy.mockImplementation(
      async () => new Response('{}', { status: 200 }),
    );
    const queue = new QueueClient({ fetchImpl });
    await queue.ack('m 1');
    await queue.nack('m2');
    expect(spy.mock.calls[0]![0]).toContain('/messages/m%201/ack');
    expect(spy.mock.calls[1]![0]).toContain('/messages/m2/nack');
  });
});
