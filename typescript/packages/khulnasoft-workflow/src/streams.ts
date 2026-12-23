import { parse, stringify } from 'devalue';

import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

import { ERROR_REDUCERS, ERROR_REVIVERS } from './error-serde.js';
import { reduceInstance, reviveInstance } from './serde.js';

/** A payload could not be encoded, or arrived in an unreadable format. */
export class SerializationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SerializationError';
  }
}

export const FRAME_HEADER_SIZE = 4;
/** Largest single frame payload, matching `@workflow/core`. */
export const MAX_FRAME_SIZE = 100_000_000;

const DEVALUE_V1 = 'devl';
const FORMAT_PREFIX_LENGTH = 4;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

// `Instance` must precede the error reducers so registered exception
// classes keep their custom serialization (Python parity).
const REDUCERS = { Instance: reduceInstance, ...ERROR_REDUCERS };
const REVIVERS = { Instance: reviveInstance, ...ERROR_REVIVERS };

function envInt(name: string, defaultValue: number, minimum = 1): number {
  const raw = process.env[name];
  if (raw === undefined) return defaultValue;
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value) || value < minimum) return defaultValue;
  return value;
}

/**
 * The stream id for a run's user stream. Mirrors
 * `@workflow/core`'s `getWorkflowRunStreamId`; a namespace is base64url
 * encoded because it reaches server-side key segments.
 */
export function workflowRunStreamId(
  runId: string,
  namespace?: string,
): string {
  const base = `${runId.replace('wrun_', 'strm_')}_user`;
  if (namespace === undefined || namespace === '') return base;
  const encoded = Buffer.from(namespace, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${base}_${encoded}`;
}

/** Wrap `payload` in its 4-byte big-endian length header. */
export function encodeFrame(payload: Uint8Array): Uint8Array {
  if (payload.length > MAX_FRAME_SIZE) {
    throw new SerializationError(
      `Stream chunk of ${payload.length} bytes exceeds the maximum frame size ` +
        `(${MAX_FRAME_SIZE}); split the data into smaller chunks before writing`,
    );
  }
  const frame = new Uint8Array(FRAME_HEADER_SIZE + payload.length);
  new DataView(frame.buffer).setUint32(0, payload.length, false);
  frame.set(payload, FRAME_HEADER_SIZE);
  return frame;
}

/** The frame a single user write becomes: `devl` + devalue payload. */
export function encodeValue(value: unknown): Uint8Array {
  const text = stringify(value, REDUCERS);
  const body = encoder.encode(text);
  const payload = new Uint8Array(FORMAT_PREFIX_LENGTH + body.length);
  payload.set(encoder.encode(DEVALUE_V1), 0);
  payload.set(body, FORMAT_PREFIX_LENGTH);
  return encodeFrame(payload);
}

/** Decode one frame payload back into a value. */
export function decodePayload(payload: Uint8Array): unknown {
  if (payload.length < FORMAT_PREFIX_LENGTH) {
    throw new SerializationError('Stream payload is shorter than its format tag');
  }
  const tag = decoder.decode(payload.subarray(0, FORMAT_PREFIX_LENGTH));
  if (tag !== DEVALUE_V1) {
    throw new SerializationError(
      `Unsupported stream payload format '${tag}'; only 'devl' is readable`,
    );
  }
  const text = decoder.decode(payload.subarray(FORMAT_PREFIX_LENGTH));
  return parse(text, REVIVERS);
}

/** Reassembles frames from transport reads of arbitrary size. */
export class FrameDecoder {
  private buffer = new Uint8Array(0);

  /** Bytes buffered as part of a frame that has not fully arrived. */
  get pending(): number {
    return this.buffer.length;
  }

  /** Yield the payload of every frame completed by `data`. */
  *feed(data: Uint8Array): Generator<Uint8Array> {
    const merged = new Uint8Array(this.buffer.length + data.length);
    merged.set(this.buffer, 0);
    merged.set(data, this.buffer.length);
    this.buffer = merged;

    while (this.buffer.length >= FRAME_HEADER_SIZE) {
      const view = new DataView(
        this.buffer.buffer,
        this.buffer.byteOffset,
        this.buffer.byteLength,
      );
      const length = view.getUint32(0, false);
      if (length > MAX_FRAME_SIZE) {
        throw new SerializationError(
          `Stream frame length ${length} exceeds the maximum (${MAX_FRAME_SIZE}); ` +
            `this usually means a non-framed stream is being read as framed`,
        );
      }
      const end = FRAME_HEADER_SIZE + length;
      if (this.buffer.length < end) return;
      yield this.buffer.slice(FRAME_HEADER_SIZE, end);
      this.buffer = this.buffer.slice(end);
    }
  }

  /** Assert the stream ended on a frame boundary. */
  finish(): void {
    if (this.buffer.length > 0) {
      throw new SerializationError(
        `Stream ended with ${this.buffer.length} bytes of incomplete frame data; ` +
          `it was truncated mid-frame`,
      );
    }
  }
}

export const MAX_RECONNECTS = 50;
export const MAX_TOTAL_RECONNECTS = 1000;

/**
 * Read a stream's frames, reopening the connection when it breaks. `source`
 * opens a fresh byte stream positioned at the next unread frame. A negative
 * `startIndex` cannot be resumed and makes the read single-shot.
 */
export async function* reconnectingFrames(
  source: (startIndex: number | undefined) => AsyncIterable<Uint8Array>,
  options: { startIndex?: number | undefined } = {},
): AsyncGenerator<Uint8Array> {
  const { startIndex } = options;
  const resumable = startIndex === undefined || startIndex >= 0;
  let position = startIndex ?? 0;
  let consumed = 0;
  let consecutive = 0;
  let total = 0;
  const maxReconnects = envInt(
    'WORKFLOW_FRAMED_STREAM_MAX_RECONNECTS',
    MAX_RECONNECTS,
  );
  const maxTotal = envInt(
    'WORKFLOW_FRAMED_STREAM_MAX_TOTAL_RECONNECTS',
    MAX_TOTAL_RECONNECTS,
  );

  for (;;) {
    const decoder = new FrameDecoder();
    const effective = resumable ? position + consumed : startIndex;
    try {
      for await (const data of source(effective)) {
        for (const payload of decoder.feed(data)) {
          consumed += 1;
          consecutive = 0;
          yield payload;
        }
      }
    } catch (error) {
      if (!resumable) throw error;
      consecutive += 1;
      total += 1;
      if (consecutive > maxReconnects) {
        throw new SerializationError(
          `Stream exceeded ${maxReconnects} consecutive reconnection attempts`,
          { cause: error },
        );
      }
      if (total > maxTotal) {
        throw new SerializationError(
          `Stream exceeded ${maxTotal} total reconnection attempts`,
          { cause: error },
        );
      }
      position += consumed;
      consumed = 0;
      continue;
    }
    decoder.finish();
    return;
  }
}

export interface StreamClientOptions extends ClientOptions {
  /** Override the stream transport (tests). */
  streamTransport?: (
    runId: string,
    name: string,
    startIndex: number | undefined,
  ) => AsyncIterable<Uint8Array>;
}

/** Build the byte transport for `runId`/`name` over `http`. */
export function streamTransportFor(
  http: KhulnasoftClient,
  runId: string,
  name: string,
): (startIndex: number | undefined) => AsyncIterable<Uint8Array> {
  return async function* (startIndex) {
    const query: Record<string, number | undefined> = {};
    if (startIndex !== undefined) query.startIndex = startIndex;
    const response = await http.requestRaw(
      `/v1/workflows/runs/${encodeURIComponent(runId)}/streams/${encodeURIComponent(name)}`,
      { query },
    );
    if (response.body === null) return;
    const reader = response.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return;
        if (value !== undefined) yield value;
      }
    } finally {
      reader.releaseLock();
    }
  };
}

/**
 * Read a run stream's values live, resuming at `startIndex`. `namespace`
 * selects a named stream; the default is the run's user stream.
 */
export async function* readStream(
  runId: string,
  options: StreamClientOptions & {
    namespace?: string;
    startIndex?: number;
    /** Validate/convert each decoded chunk. */
    type?: (value: unknown) => unknown;
  } = {},
): AsyncGenerator<unknown> {
  const http = new KhulnasoftClient(options);
  const name = workflowRunStreamId(runId, options.namespace);
  const custom = options.streamTransport;
  const transport =
    custom === undefined
      ? streamTransportFor(http, runId, name)
      : (startIndex: number | undefined) => custom(runId, name, startIndex);
  for await (const payload of reconnectingFrames(transport, {
    startIndex: options.startIndex,
  })) {
    let value = decodePayload(payload);
    if (options.type !== undefined) value = options.type(value);
    yield value;
  }
}

export interface StreamWriterOptions extends ClientOptions {
  runId: string;
  namespace?: string;
  /** Override the append transport (tests). Receives the concatenated body. */
  appendTransport?: (body: Uint8Array, close: boolean) => Promise<void>;
  /** Maximum buffered bytes before an automatic flush. */
  flushThresholdBytes?: number;
  /** Internal: resolved stream name, used by {@link WorkflowStreamWriter.withType}. */
  resolvedName?: string;
}

/**
 * A stream steps write to. Each `write` becomes one framed chunk; `drain`
 * waits for durability and `close` marks the stream complete for readers.
 */
export class WorkflowStreamWriter {
  readonly runId: string;
  readonly name: string;
  private readonly http: KhulnasoftClient;
  private readonly append: (body: Uint8Array, close: boolean) => Promise<void>;
  private readonly flushThreshold: number;
  private readonly clientOptions: StreamWriterOptions;
  private pending: Uint8Array[] = [];
  private pendingBytes = 0;
  private closed = false;
  private pump: Promise<void> = Promise.resolve();
  private codec?: (value: unknown) => unknown;

  constructor(options: StreamWriterOptions) {
    this.runId = options.runId;
    this.name =
      options.resolvedName ?? workflowRunStreamId(options.runId, options.namespace);
    this.clientOptions = options;
    this.http = new KhulnasoftClient(options);
    this.flushThreshold = options.flushThresholdBytes ?? 1024 * 1024;
    this.append =
      options.appendTransport ??
      ((body, close) => this.defaultAppend(body, close));
  }

  private async defaultAppend(body: Uint8Array, close: boolean): Promise<void> {
    const query: Record<string, string | undefined> = {};
    if (close) query.eof = '1';
    await this.http.requestRaw(
      `/v1/workflows/runs/${encodeURIComponent(this.runId)}/streams/${encodeURIComponent(this.name)}`,
      {
        method: 'POST',
        query,
        headers: { 'content-type': 'application/octet-stream' },
        body,
      },
    );
  }

  /** Return a writer that applies `dump` to values before encoding. */
  withType(dump: (value: unknown) => unknown): WorkflowStreamWriter {
    const writer = new WorkflowStreamWriter({
      ...this.clientOptions,
      resolvedName: this.name,
      appendTransport: this.append,
      flushThresholdBytes: this.flushThreshold,
    });
    writer.codec = dump;
    return writer;
  }

  /** Append `value` as one chunk; resolves once buffered and ordered. */
  async write(value: unknown): Promise<void> {
    if (this.closed) throw new Error('Cannot write to a closed stream');
    const dumped = this.codec === undefined ? value : this.codec(value);
    const frame = encodeValue(dumped);
    this.pending.push(frame);
    this.pendingBytes += frame.length;
    if (this.pendingBytes >= this.flushThreshold) await this.drain();
  }

  /** Append every item `source` yields, in order. */
  async writeFrom(source: AsyncIterable<unknown>): Promise<void> {
    for await (const value of source) await this.write(value);
  }

  /** Send all buffered frames, then wait for in-flight sends. */
  async drain(): Promise<void> {
    const frames = this.pending;
    this.pending = [];
    this.pendingBytes = 0;
    if (frames.length > 0) {
      const body = concatFrames(frames);
      this.pump = this.pump.then(() => this.append(body, false));
    }
    await this.pump;
  }

  /** Drain, then mark the stream complete so readers see the end. */
  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await this.drain();
    await this.append(new Uint8Array(0), true);
  }
}

function concatFrames(frames: Uint8Array[]): Uint8Array {
  const total = frames.reduce((n, f) => n + f.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const frame of frames) {
    out.set(frame, offset);
    offset += frame.length;
  }
  return out;
}

/**
 * A read handle to a stream outside a step context; writes are refused.
 * Mirrors Python's `WorkflowStreamHandle`.
 */
export class WorkflowStreamHandle {
  readonly runId: string;
  readonly name: string;
  private readonly http: KhulnasoftClient;

  constructor(runId: string, name: string, options: ClientOptions = {}) {
    this.runId = runId;
    this.name = name;
    this.http = new KhulnasoftClient(options);
  }

  private refuse(): never {
    throw new Error(
      `Cannot write to stream '${this.name}' outside a workflow step`,
    );
  }

  async write(_value: unknown): Promise<void> {
    this.refuse();
  }

  async drain(): Promise<void> {
    this.refuse();
  }

  async close(): Promise<void> {
    this.refuse();
  }

  /** Read this stream's values from its current tail. */
  readable(options: { startIndex?: number } = {}): AsyncGenerator<unknown> {
    const transport = streamTransportFor(this.http, this.runId, this.name);
    return (async function* () {
      for await (const payload of reconnectingFrames(transport, {
        startIndex: options.startIndex,
      })) {
        yield decodePayload(payload);
      }
    })();
  }
}
