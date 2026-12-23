import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

export type WorkflowStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface WorkflowRun {
  id: string;
  workflowId?: string;
  status: WorkflowStatus;
  createdAt?: string;
  completedAt?: string;
}

export interface StartRunInput {
  workflowId?: string;
  /** Inline workflow definition when no workflowId is given. */
  definition?: unknown;
  input?: unknown;
}

export type WorkflowClientOptions = ClientOptions;

/** Workflow service client: run lifecycle management. */
export class WorkflowClient {
  private readonly http: KhulnasoftClient;

  constructor(options: WorkflowClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  /** Start a workflow run. */
  async start(input: StartRunInput): Promise<WorkflowRun> {
    return this.http.post<WorkflowRun>('/v1/workflows/runs', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  }

  /** Alias matching the Python `start` export. */
  startRun(input: StartRunInput): Promise<WorkflowRun> {
    return this.start(input);
  }

  async get(runId: string): Promise<WorkflowRun> {
    return this.http.get<WorkflowRun>(
      `/v1/workflows/runs/${encodeURIComponent(runId)}`,
    );
  }

  /** Fetch a run by id (Python `get_run` parity). */
  getRun(runId: string): Promise<WorkflowRun> {
    return this.get(runId);
  }

  async cancel(runId: string): Promise<WorkflowRun> {
    return this.http.post<WorkflowRun>(
      `/v1/workflows/runs/${encodeURIComponent(runId)}/cancel`,
    );
  }

  async *iterateRuns(options: {
    status?: WorkflowStatus;
    limit?: number;
  } = {}): AsyncGenerator<WorkflowRun> {
    let cursor: string | undefined;
    do {
      const query: Record<string, string | number | undefined> = {};
      if (options.status !== undefined) query.status = options.status;
      if (options.limit !== undefined) query.limit = options.limit;
      if (cursor !== undefined) query.cursor = cursor;
      const page = await this.http.get<{
        runs: WorkflowRun[];
        cursor?: string;
      }>('/v1/workflows/runs', { query });
      for (const run of page.runs) yield run;
      cursor = page.cursor;
    } while (cursor !== undefined);
  }
}

export function getWorkflowService(
  options?: WorkflowClientOptions,
): WorkflowClient {
  return new WorkflowClient(options);
}

export {
  CLASS_ID_PREFIX,
  Registry,
  currentRegistryInstance,
  defaultClassId,
  reduceInstance,
  registerBuiltins,
  registerSerializable,
  registrationHint,
  reviveInstance,
  serializable,
  withRegistry,
} from './serde.js';
export type { SerializableOptions, SerializableRegistration } from './serde.js';

export {
  getRun,
  Run,
  WorkflowRunFailedError,
} from './run.js';
export type {
  ReturnValueResult,
  RunClientOptions,
  StreamInfo,
} from './run.js';

export {
  decodePayload,
  encodeFrame,
  encodeValue,
  FrameDecoder,
  MAX_FRAME_SIZE,
  MAX_RECONNECTS,
  MAX_TOTAL_RECONNECTS,
  readStream,
  reconnectingFrames,
  streamTransportFor,
  workflowRunStreamId,
  WorkflowStreamHandle,
  WorkflowStreamWriter,
} from './streams.js';
export type {
  StreamClientOptions,
  StreamWriterOptions,
} from './streams.js';

export { parseDurationToDate } from './duration.js';
export type { DurationParam } from './duration.js';
export {
  DEFAULT_RETRY_AFTER_SECONDS,
  FatalError,
  HookConflictError,
  HookDisposedError,
  RemoteError,
  RetryableError,
  StepCancelledError,
} from './errors.js';
export {
  ERROR_REDUCERS,
  ERROR_REVIVERS,
  ERROR_TAG,
  FOREIGN_ERROR_TAGS,
  HOOK_CONFLICT_ERROR_TAG,
  hydrateError,
  RETRYABLE_ERROR_TAG,
} from './error-serde.js';
export type { ErrorPayload } from './error-serde.js';

export {
  compressZstd,
  decompressGzip,
  decompressZstd,
  maybeCompress,
  COMPRESSION_MIN_BYTES,
  COMPRESSION_MIN_SAVINGS_RATIO,
  DecompressionError,
  GZIP_PREFIX,
  ZSTD_LEVEL,
  ZSTD_PREFIX,
} from './compression.js';
export {
  DEVALUE_V1,
  ENCRYPTED_FORMAT,
  FORMAT_PREFIX_LENGTH,
  GZIP_FORMAT,
  hydratePayload,
  isEncrypted,
  PayloadEncoder,
  SEALED_FORMAT,
  SerializationError,
  ZSTD_FORMAT,
} from './serialization.js';
export type { PayloadEncoderOptions } from './serialization.js';

export {
  applyAttributeChanges,
  ATTRIBUTE_KEY_MAX_LENGTH,
  ATTRIBUTE_MAX_PER_RUN,
  ATTRIBUTE_VALUE_MAX_BYTES,
  AttributeValidationError,
  RESERVED_ATTRIBUTE_KEY_PREFIX,
  validateAttributeChanges,
  validateKey,
  validateValue,
} from './attributes.js';
export {
  customAlphabet,
  customRandom,
  DEFAULT_SIZE,
  generate,
  URL_ALPHABET,
} from './nanoid.js';
export { utf16CodeUnitLength } from './utils.js';

export {
  decodeKey,
  deriveRunKey,
  deriveRunKeyPair,
  deriveRunPublicKey,
  DecryptionError,
  encryptEnvelope,
  hkdfSha256,
  KEY_LENGTH,
  NONCE_LENGTH,
  openEnvelope,
  openSealedEnvelope,
  sealEnvelope,
  TAG_LENGTH,
} from './encryption.js';
export type { RunKeyPair } from './encryption.js';

export {
  getPhysicalTopic,
  getQueueName,
  getQueueTopicPrefix,
  HOOK_RESUME_INPUT_VERSION,
  QUEUE_CONSUMER_GROUP,
  SPEC_VERSION_CURRENT,
  SPEC_VERSION_MAX_SUPPORTED,
  SPEC_VERSION_SUPPORTS_COMPRESSION,
  validateQueueNamespace,
  WORKFLOW_CORE_COMPAT_VERSION,
  WORKFLOW_CORE_COMPRESSION_MIN_VERSION,
  WORKFLOW_CORE_ENCRYPTION_MIN_VERSION,
} from './world.js';
export type { QueuePrefix, TraceCarrier } from './world.js';

export {
  HOOK_EVENTS_REQUIRING_EXISTENCE,
  payloadEncoderForRun,
} from './world-models.js';
export type {
  AttrSetEvent,
  AttrSetEventData,
  AttributeChange,
  AttributeWriter,
  BaseEvent,
  BaseWorkflowRun,
  BaseWorkflowStep,
  CreateEventRequest,
  Event,
  HealthCheckPayload,
  Hook,
  HookConflictEvent,
  HookConflictEventData,
  HookCreatedEvent,
  HookCreatedEventData,
  HookDisposedEvent,
  HookReceivedEvent,
  HookReceivedEventData,
  HookResumeInput,
  NoopEvent,
  NoopEventData,
  PaginatedResult,
  PaginationOptions,
  QueuePayload,
  RunCancelledEvent,
  RunCancelledEventData,
  RunCompletedEvent,
  RunCompletedEventData,
  RunCreatedEvent,
  RunCreatedEventData,
  RunFailedEvent,
  RunFailedEventData,
  RunInput,
  RunStartedEvent,
  RunStartedEventData,
  ServerProps,
  StepCompletedEvent,
  StepCompletedEventData,
  StepCreatedEvent,
  StepCreatedEventData,
  StepFailedEvent,
  StepFailedEventData,
  StepRetryingEvent,
  StepRetryingEventData,
  StepStartedEvent,
  StepStartedEventData,
  StepStatus,
  StreamChunk,
  StreamInfo as WorldStreamInfo,
  WaitCompletedEvent,
  WaitCreatedEvent,
  WaitCreatedEventData,
  WorkflowInvokePayload,
  WorkflowRun as WorkflowRunEntity,
  WorkflowRunStatus,
  WorkflowStep,
} from './world-models.js';
