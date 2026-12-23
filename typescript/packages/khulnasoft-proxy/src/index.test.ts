import { describe, expect, it } from 'vitest';

import { createProxy, toProxyRequest, toWebResponse } from './index.js';

describe('proxy conversion', () => {
  it('round-trips a JSON request through the proxy', async () => {
    const proxy = createProxy(async (req) => ({
      status: 200,
      body: { echo: req.body, method: req.method },
    }));
    const res = await proxy.handle(
      new Request('https://api.test/x', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hello: 'world' }),
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      echo: { hello: 'world' },
      method: 'POST',
    });
  });

  it('toProxyRequest captures headers and skips body on GET', async () => {
    const req = await toProxyRequest(
      new Request('https://x.test/', { headers: { 'x-a': '1' } }),
    );
    expect(req.headers['x-a']).toBe('1');
    expect(req.body).toBeUndefined();
  });

  it('toWebResponse serializes objects with json content-type', () => {
    const res = toWebResponse({ status: 201, body: { id: 1 } });
    expect(res.headers.get('content-type')).toBe('application/json');
  });
});
