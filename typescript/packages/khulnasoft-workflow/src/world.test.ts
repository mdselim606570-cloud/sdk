import { describe, expect, it } from 'vitest';

import { SanitizedName } from '@khulnasoft/queue';

import {
  getPhysicalTopic,
  getQueueName,
  getQueueTopicPrefix,
  HOOK_RESUME_INPUT_VERSION,
  QUEUE_CONSUMER_GROUP,
  SPEC_VERSION_CURRENT,
  SPEC_VERSION_MAX_SUPPORTED,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  validateQueueNamespace,
} from './world.js';

describe('queue naming', () => {
  it('validates namespaces', () => {
    expect(() => validateQueueNamespace('Bad')).toThrow(/Invalid queue namespace/);
    expect(() => validateQueueNamespace('1abc')).toThrow(/Invalid queue namespace/);
    expect(() => validateQueueNamespace('okns1')).not.toThrow();
    expect(() => validateQueueNamespace('ok_ns')).toThrow(/Invalid queue namespace/);
    expect(() => validateQueueNamespace(null)).not.toThrow();
  });

  it('builds prefixes and names', () => {
    expect(getQueueTopicPrefix()).toBe('__wkf_workflow_');
    expect(getQueueTopicPrefix('acme')).toBe('__acme_wkf_workflow_');
    expect(getQueueName('run-1')).toBe('__wkf_workflow_run-1');
    expect(getQueueName('run-1', 'acme')).toBe('__acme_wkf_workflow_run-1');
    expect(() => getQueueName('x', 'BAD')).toThrow(/Invalid queue namespace/);
  });

  it('maps logical names to physical topics', () => {
    expect(getPhysicalTopic('__wkf_workflow_run-1')).toBeInstanceOf(SanitizedName);
    expect(getPhysicalTopic('__wkf_workflow_run-1').value).toBe(
      '__wkf_workflow_run-1',
    );
    expect(getPhysicalTopic('a b.c/d').value).toBe('a-b-c-d');
    expect(getPhysicalTopic('héllo').value).toBe('h-llo');
  });

  it('exposes spec version constants', () => {
    expect(SPEC_VERSION_CURRENT).toBe(5);
    expect(SPEC_VERSION_MAX_SUPPORTED).toBe(7);
    expect(SPEC_VERSION_SUPPORTS_COMPRESSION).toBe(5);
    expect(HOOK_RESUME_INPUT_VERSION).toBe(1);
    expect(QUEUE_CONSUMER_GROUP.value).toBe('default');
  });
});
