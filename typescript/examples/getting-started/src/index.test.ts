import { describe, expect, it } from 'vitest';

import { demo } from './index.js';

describe('getting-started demo', () => {
  it('runs all offline sections and reports output', async () => {
    const lines = await demo();
    expect(lines.some((l) => l.startsWith('tenant=acme'))).toBe(true);
    expect(lines.some((l) => l.startsWith('cache=world'))).toBe(true);
    expect(lines.some((l) => l.startsWith('blob='))).toBe(true);
  });
});
