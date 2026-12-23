import { describe, expect, it } from 'vitest';

import {
  BlobClient,
  KhulnasoftClient,
  MemoryRuntimeCache,
  PassportClient,
  QueueClient,
  SandboxClient,
  TelemetryClient,
  WorkflowClient,
  parseCron,
} from './index.js';

describe('umbrella package', () => {
  it('re-exports all service clients and utilities', () => {
    expect(BlobClient).toBeTypeOf('function');
    expect(QueueClient).toBeTypeOf('function');
    expect(SandboxClient).toBeTypeOf('function');
    expect(WorkflowClient).toBeTypeOf('function');
    expect(PassportClient).toBeTypeOf('function');
    expect(KhulnasoftClient).toBeTypeOf('function');
    expect(TelemetryClient).toBeTypeOf('function');
    expect(MemoryRuntimeCache).toBeTypeOf('function');
    expect(parseCron('0 * * * *').hour.values).toContain(0);
  });
});
