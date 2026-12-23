import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

/** Return value envelope for a finished run. */
export interface ReturnValueResult {
  status: 'completed' | 'failed' | 'cancelled';
  value?: unknown;
  errorCode?: string;
}

export class WorkflowRunFailedError extends Error {
  readonly runId: string;
  readonly errorCode?: string;
  constructor(runId: string, value: unknown, errorCode?: string) {
    super(
      `workflow run ${runId} failed${errorCode ? ` (${errorCode})` : ''}: ${
        typeof value === 'string' ? value : JSON.stringify(value)
      }`,
    );
    this.name = 'WorkflowRunFailedError';
    this.runId = runId;
    if (errorCode !== undefined) this.errorCode = errorCode;
  }
}

export interface StreamInfo {
  /** Index of the last written chunk; -1 when nothing written. */
  tailIndex: number;
  closed: boolean;
}

export interface RunClientOptions extends ClientOptions {}

const CANCEL_REASON_MAX = 512;

function utf16Length(s: string): number {
  return s.length;
}

/**
 * A handle to a single workflow run: status, attributes, termination,
 * return value, and step-stream reads. Mirrors Python `workflow.Run`.
 */
export class Run<T = unknown> {
  readonly runId: string;
  private readonly http: KhulnasoftClient;
  private readonly outputValidator?: (value: unknown) => T;

  constructor(
    runId: string,
    http: KhulnasoftClient,
    outputValidator?: (value: unknown) => T,
  ) {
    this.runId = runId;
    this.http = http;
    if (outputValidator !== undefined) this.outputValidator = outputValidator;
  }

  /** Current run status. */
  async status(): Promise<string> {
    const res = await this.http.get<{ status: string }>(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}`,
    );
    return res.status;
  }

  /** Arbitrary run attributes. */
  async attributes(): Promise<Record<string, string>> {
    return this.http.get<Record<string, string>>(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}/attributes`,
    );
  }

  /**
   * Terminate the run (marks it cancelled). Does not deliver
   * `CancelledError` to the workflow or running steps.
   */
  async terminate(options: { reason?: string } = {}): Promise<void> {
    if (
      options.reason !== undefined &&
      utf16Length(options.reason) > CANCEL_REASON_MAX
    ) {
      throw new RangeError(
        'cancelReason must be at most 512 UTF-16 code units',
      );
    }
    const body: Record<string, unknown> = {};
    if (options.reason !== undefined) body.reason = options.reason;
    await this.http.post(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}/terminate`,
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
  }

  /** Fetch and validate the run's return value once finished. */
  async returnValue(): Promise<T> {
    const result = await this.http.get<ReturnValueResult>(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}/return-value`,
    );
    if (result.status === 'cancelled') {
      throw new Error('workflow cancelled');
    }
    if (result.status === 'failed') {
      throw new WorkflowRunFailedError(
        this.runId,
        result.value,
        result.errorCode,
      );
    }
    if (this.outputValidator === undefined) return result.value as T;
    return this.outputValidator(result.value);
  }

  /**
   * Read what the run's steps stream, as they stream it. `startIndex`
   * resumes exactly (positive) or reads from the tail (negative).
   */
  async *readable(options: {
    namespace?: string;
    startIndex?: number;
  } = {}): AsyncGenerator<unknown> {
    const name = streamName(this.runId, options.namespace);
    let cursor = options.startIndex;
    for (;;) {
      const query: Record<string, string | number | undefined> = {};
      if (cursor !== undefined) query.startIndex = cursor;
      const page = await this.http.get<{
        chunks: unknown[];
        nextIndex?: number;
        closed?: boolean;
      }>(`/v1/workflows/runs/${encodeURIComponent(this.runId)}/streams/${encodeURIComponent(name)}`, {
        query,
      });
      for (const chunk of page.chunks) yield chunk;
      if (page.closed === true || page.chunks.length === 0) return;
      cursor = page.nextIndex;
      if (cursor === undefined) return;
    }
  }

  /** {@link readable} restricted to byte chunks. */
  async *readableBytes(options: {
    namespace?: string;
    startIndex?: number;
  } = {}): AsyncGenerator<Uint8Array> {
    for await (const chunk of this.readable(options)) {
      if (!(chunk instanceof Uint8Array)) {
        throw new TypeError(
          `Stream chunk is ${chunk === null ? 'null' : typeof chunk}, not bytes; use readable() for a stream of values`,
        );
      }
      yield chunk;
    }
  }

  /** The stream's last chunk index and closed flag. */
  async streamInfo(options: { namespace?: string } = {}): Promise<StreamInfo> {
    const name = streamName(this.runId, options.namespace);
    return this.http.get<StreamInfo>(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}/streams/${encodeURIComponent(name)}/info`,
    );
  }

  /** Every stream this run has written to. */
  async listStreams(): Promise<string[]> {
    const res = await this.http.get<{ streams: string[] }>(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}/streams`,
    );
    return res.streams;
  }
}

function streamName(runId: string, namespace?: string): string {
  return namespace === undefined
    ? `run//${runId}//default`
    : `run//${runId}//${namespace}`;
}

/** Build a {@link Run} handle for `runId`. */
export function getRun<T = unknown>(
  runId: string,
  options: RunClientOptions & {
    /** Validate/convert the decoded return value. */
    outputValidator?: (value: unknown) => T;
  } = {},
): Run<T> {
  const http = new KhulnasoftClient(options);
  const validator = options.outputValidator;
  return new Run<T>(
    runId,
    http,
    validator === undefined ? undefined : (v) => validator(v),
  );
}
