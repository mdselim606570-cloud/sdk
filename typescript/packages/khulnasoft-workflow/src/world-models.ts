import { clean, gte, valid } from 'semver';

import { PayloadEncoder } from './serialization.js';
import {
  SPEC_VERSION_CURRENT,
  SPEC_VERSION_MAX_SUPPORTED,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  WORKFLOW_CORE_COMPRESSION_MIN_VERSION,
  WORKFLOW_CORE_ENCRYPTION_MIN_VERSION,
} from './world.js';

/** Wire-format types for the workflow world protocol (camelCase on the wire). */

export type WorkflowRunStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';
export type StepStatus = WorkflowRunStatus;

export interface RunInput {
  input: unknown;
  deploymentId: string;
  workflowName: string;
  specVersion: number;
  executionContext?: Record<string, unknown>;
  attributes?: Record<string, string>;
  allowReservedAttributes?: true;
  encryptionPublicKey?: string;
  environment?: string;
}

export interface HookResumeInput {
  resumeId: string;
  hookId: string;
  token: string;
  payload: Uint8Array;
  payloadDigest: string;
  deploymentId?: string;
}

/**
 * Payload for invoking a workflow. Step invocations ride this same payload on
 * the workflow topic: a message carrying `stepId` asks the receiver to
 * execute that step before the run is replayed.
 */
export interface WorkflowInvokePayload {
  runId: string;
  /** Run creation data for the resilient-start path, on first deliveries only. */
  runInput?: RunInput;
  /** Hook payload for the lazy-hook-resume path. */
  hookInput?: HookResumeInput;
  /** Step ID for step execution on the combined handler. */
  stepId?: string;
  /** Step name, sent alongside stepId. */
  stepName?: string;
  traceCarrier?: Record<string, string>;
  requestedAt?: string;
}

/** Health-check payload verifying the queue pipeline end to end. */
export interface HealthCheckPayload {
  /** Discriminator — required, never defaulted. */
  __healthCheck: true;
  correlationId: string;
  runId?: string;
}

export type QueuePayload = WorkflowInvokePayload | HealthCheckPayload;

export interface ServerProps {
  runId: string;
  eventId: string;
  createdAt: string;
  resumeId?: string;
}

export interface BaseWorkflowRun {
  runId: string;
  status: WorkflowRunStatus;
  deploymentId: string;
  workflowName: string;
  /** Optional for backwards compatibility; defaults to 1 (legacy) when reading. */
  specVersion?: number;
  executionContext?: Record<string, unknown>;
  /** `run_created` returns `'[Circular]'`; `run_completed` returns input_ref. */
  input?: Uint8Array | string | null;
  output?: Uint8Array | null;
  /** Serialized error payload, or a legacy {message, stack, code} value. */
  error?: unknown;
  /** Kept outside the payload so it remains available without decryption. */
  errorCode?: string;
  attributes: Record<string, string>;
  encryptionPublicKey?: string;
  expiredAt?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type WorkflowRun =
  | (BaseWorkflowRun & { status: 'pending' | 'running'; output?: null; error?: null })
  | (BaseWorkflowRun & { status: 'cancelled'; completedAt: string })
  | (BaseWorkflowRun & { status: 'completed'; error?: null })
  | (BaseWorkflowRun & { status: 'failed' });

export interface BaseWorkflowStep {
  runId: string;
  stepId: string;
  stepName: string;
  status: StepStatus;
  input?: Uint8Array | null;
  output?: Uint8Array | null;
  /** Latest serialized error from `step_retrying` or `step_failed`. */
  error?: unknown;
  attempt: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
  retryAfter?: string;
  specVersion?: number;
}

export type WorkflowStep =
  | (BaseWorkflowStep & { status: 'pending' | 'running'; output?: null })
  | (BaseWorkflowStep & { status: 'cancelled' | 'failed' })
  | (BaseWorkflowStep & { status: 'completed' });

export interface AttributeChange {
  key: string;
  /** `null` removes the key — the null is load-bearing, never dropped. */
  value: string | null;
}

export type AttributeWriter =
  | { type: 'workflow' }
  | { type: 'step'; stepId: string; attempt: number };

export interface BaseEvent {
  eventType: string;
  correlationId?: string;
  specVersion: number;
  serverProps?: ServerProps;
}

export interface RunCreatedEventData {
  deploymentId: string;
  workflowName: string;
  input: Uint8Array;
  executionContext?: Record<string, unknown>;
  encryptionPublicKey?: string;
}
export interface RunCreatedEvent extends BaseEvent {
  eventType: 'run_created';
  eventData: RunCreatedEventData;
}

export interface RunStartedEventData {
  input?: unknown;
  deploymentId?: string;
  workflowName?: string;
  executionContext?: Record<string, unknown>;
  attributes?: Record<string, string>;
  allowReservedAttributes?: true;
  encryptionPublicKey?: string;
}
export interface RunStartedEvent extends BaseEvent {
  eventType: 'run_started';
  eventData?: RunStartedEventData;
}

export interface RunCompletedEventData {
  output: Uint8Array;
}
export interface RunCompletedEvent extends BaseEvent {
  eventType: 'run_completed';
  eventData: RunCompletedEventData;
}

export interface RunFailedEventData {
  error: unknown;
  errorCode?: string;
}
export interface RunFailedEvent extends BaseEvent {
  eventType: 'run_failed';
  eventData: RunFailedEventData;
}

export interface RunCancelledEventData {
  cancelReason?: string;
}
export interface RunCancelledEvent extends BaseEvent {
  eventType: 'run_cancelled';
  eventData?: RunCancelledEventData;
}

export interface AttrSetEventData {
  changes: AttributeChange[];
  writer: AttributeWriter;
  allowReservedAttributes?: true;
}
export interface AttrSetEvent extends BaseEvent {
  eventType: 'attr_set';
  eventData: AttrSetEventData;
}

export interface StepCreatedEventData {
  stepName: string;
  input: Uint8Array | Record<string, unknown>;
}
export interface StepCreatedEvent extends BaseEvent {
  eventType: 'step_created';
  correlationId: string;
  eventData: StepCreatedEventData;
}

export interface StepStartedEventData {
  attempt?: number;
}
export interface StepStartedEvent extends BaseEvent {
  eventType: 'step_started';
  correlationId: string;
  eventData?: StepStartedEventData;
}

export interface StepRetryingEventData {
  error: unknown;
  retryAfter?: string;
}
export interface StepRetryingEvent extends BaseEvent {
  eventType: 'step_retrying';
  correlationId: string;
  eventData: StepRetryingEventData;
}

export interface StepCompletedEventData {
  result?: Uint8Array | unknown;
}
export interface StepCompletedEvent extends BaseEvent {
  eventType: 'step_completed';
  correlationId: string;
  eventData: StepCompletedEventData;
}

export interface StepFailedEventData {
  error: unknown;
}
export interface StepFailedEvent extends BaseEvent {
  eventType: 'step_failed';
  correlationId: string;
  eventData: StepFailedEventData;
}

export interface Hook {
  runId: string;
  hookId: string;
  token: string;
  ownerId: string;
  projectId: string;
  environment: string;
  metadata?: Uint8Array | null;
  createdAt: string;
  specVersion?: number;
  isWebhook?: boolean;
  isSystem?: boolean;
}

export interface HookCreatedEventData {
  token: string;
  metadata?: Uint8Array | null;
  /** Always sent — a missing `isWebhook` reads as a legacy webhook. */
  isWebhook: boolean;
  isSystem?: boolean;
}
export interface HookCreatedEvent extends BaseEvent {
  eventType: 'hook_created';
  correlationId: string;
  eventData: HookCreatedEventData;
}

export interface HookReceivedEventData {
  payload: Uint8Array;
  token?: string;
}
export interface HookReceivedEvent extends BaseEvent {
  eventType: 'hook_received';
  correlationId: string;
  eventData: HookReceivedEventData;
}

export interface HookDisposedEvent extends BaseEvent {
  eventType: 'hook_disposed';
  correlationId: string;
}

export interface HookConflictEventData {
  token: string;
  conflictingRunId?: string;
}
export interface HookConflictEvent extends BaseEvent {
  eventType: 'hook_conflict';
  correlationId: string;
  eventData: HookConflictEventData;
}

export interface WaitCreatedEventData {
  resumeAt: string;
}
export interface WaitCreatedEvent extends BaseEvent {
  eventType: 'wait_created';
  correlationId: string;
  eventData: WaitCreatedEventData;
}

export interface WaitCompletedEvent extends BaseEvent {
  eventType: 'wait_completed';
  correlationId: string;
}

export interface NoopEventData {
  sealed?: boolean;
  [key: string]: unknown;
}
export interface NoopEvent extends BaseEvent {
  eventType: 'noop';
  eventData?: NoopEventData;
}

/** Events a writer may create (excludes `run_created`, which the world writes atomically). */
export type CreateEventRequest =
  | RunStartedEvent
  | RunCompletedEvent
  | RunFailedEvent
  | RunCancelledEvent
  | AttrSetEvent
  | StepCreatedEvent
  | StepStartedEvent
  | StepRetryingEvent
  | StepCompletedEvent
  | StepFailedEvent
  | HookCreatedEvent
  | HookReceivedEvent
  | HookDisposedEvent
  | WaitCreatedEvent
  | WaitCompletedEvent;

export type Event =
  | RunCreatedEvent
  | CreateEventRequest
  | RunCancelledEvent
  | HookConflictEvent
  | NoopEvent;

/** Hook events that require the target hook to still exist. */
export const HOOK_EVENTS_REQUIRING_EXISTENCE = new Set([
  'hook_disposed',
  'hook_received',
]);

export interface PaginationOptions {
  limit?: number;
  cursor?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedResult<T> {
  data: T[];
  cursor: string | null;
  hasMore: boolean;
}

export interface StreamInfo {
  tailIndex: number;
  closed: boolean;
}

export interface StreamChunk {
  index: number;
  payload: Uint8Array;
}

/**
 * Build the `PayloadEncoder` a run's spec version and target core version
 * allow — compression only for spec ≥ 5 and encryption only when the target
 * `@workflow/core` is new enough.
 */
export function payloadEncoderForRun(
  run: Pick<BaseWorkflowRun, 'specVersion' | 'executionContext'>,
  options: {
    encryptionKey?: Uint8Array;
    recipientPublicKey?: Uint8Array;
    checkTargetCoreVersion?: boolean;
  } = {},
): PayloadEncoder {
  if (options.encryptionKey !== undefined && options.recipientPublicKey !== undefined) {
    throw new Error('A payload encoder cannot both encrypt and seal');
  }
  let compression = (run.specVersion ?? 0) >= SPEC_VERSION_SUPPORTS_COMPRESSION;
  let encryptionKey = options.encryptionKey;
  const recipientPublicKey = options.recipientPublicKey;

  if (options.checkTargetCoreVersion === true) {
    const versionStr = run.executionContext?.['workflowCoreVersion'];
    const normalized =
      typeof versionStr === 'string' ? clean(versionStr) ?? undefined : undefined;
    if (normalized === undefined || valid(normalized) === null) {
      encryptionKey = undefined;
      compression = false;
    } else {
      if (!gte(normalized, WORKFLOW_CORE_ENCRYPTION_MIN_VERSION)) {
        encryptionKey = undefined;
      }
      if (!gte(normalized, WORKFLOW_CORE_COMPRESSION_MIN_VERSION)) {
        compression = false;
      }
    }
  }

  return new PayloadEncoder({
    compression,
    ...(encryptionKey !== undefined ? { encryptionKey } : {}),
    ...(recipientPublicKey !== undefined ? { recipientPublicKey } : {}),
  });
}

export { SPEC_VERSION_CURRENT, SPEC_VERSION_MAX_SUPPORTED };
