import { SanitizedName } from '@khulnasoft/queue';

export type QueuePrefix = string;
/** OpenTelemetry trace context for distributed tracing. */
export type TraceCarrier = Record<string, string>;

const QUEUE_NAMESPACE_PATTERN = /^[a-z][a-z0-9]*$/;

/** Validate an optional workflow queue namespace. */
export function validateQueueNamespace(namespace: string | null | undefined): void {
  if (namespace !== null && namespace !== undefined && !QUEUE_NAMESPACE_PATTERN.test(namespace)) {
    throw new Error(
      `Invalid queue namespace "${namespace}": must be lowercase alphanumeric, ` +
        'starting with a letter',
    );
  }
}

/** Build the workflow queue prefix for an optional namespace. */
export function getQueueTopicPrefix(namespace?: string | null): QueuePrefix {
  validateQueueNamespace(namespace);
  if (namespace !== null && namespace !== undefined) {
    return `__${namespace}_wkf_workflow_`;
  }
  return '__wkf_workflow_';
}

/** Build a queue name for an optional namespace. */
export function getQueueName(identifier: string, namespace?: string | null): string {
  return `${getQueueTopicPrefix(namespace)}${identifier}`;
}

/**
 * The consumer group workflow subscribers register under. Dispatch is keyed
 * on `(consumer_group, topic)`, so a subscriber registered under a group the
 * delivery does not name is never called.
 */
export const QUEUE_CONSUMER_GROUP = new SanitizedName('default');

/**
 * Map a logical queue name onto the VQS topic it is published to: replace
 * anything outside `[A-Za-z0-9-_]` with `-`. `sanitizeName()` must not be
 * used — its reversible encoding would put the result outside the
 * `__wkf_*` prefix workflow topics are recognized by.
 */
export function getPhysicalTopic(queueName: string): SanitizedName {
  return new SanitizedName(
    [...queueName]
      .map((char) =>
        /^[A-Za-z0-9_-]$/.test(char) ? char : '-',
      )
      .join(''),
  );
}

// Spec versions, mirroring `@workflow/world`'s `spec-version.ts`. The number
// a row carries is a capability claim read by the *other* SDK:
//
//   1  legacy: direct entity mutation, unprefixed JSON payloads
//   2  event sourcing, format-prefixed (`devl`) payloads
//   3  CBOR queue transport
//   4  native attributes (`attr_set`)
//   5  payloads may be zstd- or gzip-compressed
//   6  slot-numbered event ids
//   7  sealed log: `noop` rows fill slots whose writer died before committing
export const SPEC_VERSION_SUPPORTS_COMPRESSION = 5;
export const SPEC_VERSION_CURRENT = 5;
export const SPEC_VERSION_MAX_SUPPORTED = 7;

/**
 * The highest synthetic `@workflow/core` version whose wire capabilities this
 * SDK has audited. Deliberately not the package version: upstream uses the
 * field to choose formats for cross-deployment writes.
 */
export const WORKFLOW_CORE_COMPAT_VERSION = '4.2.0';

// First upstream release that can read the symmetric `encr` payload format.
export const WORKFLOW_CORE_ENCRYPTION_MIN_VERSION = '4.2.0-beta.64';
export const WORKFLOW_CORE_COMPRESSION_MIN_VERSION = '5.0.0-beta.18';

/**
 * Which version of "lazy hook resume" this SDK's queue consumer implements.
 * Mirrors `HOOK_RESUME_INPUT_VERSION` in `@workflow/world`'s `hooks.ts`.
 */
export const HOOK_RESUME_INPUT_VERSION = 1;
