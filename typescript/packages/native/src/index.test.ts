import { describe, expect, it } from 'vitest';

import { PKG_NAME } from './index.js';

describe('package scaffold', () => {
  it('exposes its package name', () => {
    expect(PKG_NAME).toMatch(/^@typescript\//);
  });
});
