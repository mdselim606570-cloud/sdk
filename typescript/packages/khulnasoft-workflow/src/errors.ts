import { parseDurationToDate } from './duration.js';
import type { DurationParam } from './duration.js';

export const DEFAULT_RETRY_AFTER_SECONDS = 1;

/** An error the workflow runtime must not retry. */
export class FatalError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'FatalError';
  }
}

/** The step was cancelled before it could complete. */
export class StepCancelledError extends FatalError {
  constructor(message = 'step cancelled', options?: ErrorOptions) {
    super(message, options);
    this.name = 'StepCancelledError';
  }
}

/** A hook token collided with a live hook on another run. */
export class HookConflictError extends Error {
  readonly token: string;
  readonly conflictingRunId?: string;
  constructor(token: string, conflictingRunId?: string) {
    super(
      conflictingRunId === undefined
        ? `Hook token "${token}" conflicts with a live hook`
        : `Hook token "${token}" conflicts with run ${conflictingRunId}`,
    );
    this.name = 'HookConflictError';
    this.token = token;
    if (conflictingRunId !== undefined) this.conflictingRunId = conflictingRunId;
  }
}

/** A hook token that has been disposed. */
export class HookDisposedError extends Error {
  readonly token: string;
  constructor(token: string) {
    super(`Hook token "${token}" has been disposed`);
    this.name = 'HookDisposedError';
    this.token = token;
  }
}

/** An error whose class is unavailable on this side of the wire. */
export class RemoteError extends Error {
  readonly name: string;
  readonly message: string;
  /** Original wire tag when revived from a foreign error payload. */
  wireTag?: string;
  /** Original wire payload, preserved for re-serialization. */
  wirePayload?: Record<string, unknown>;

  constructor(message: string, options: { name: string } & ErrorOptions) {
    super(message, options);
    this.name = options.name;
    this.message = message;
  }
}

/**
 * A step failure that sets how long to wait before the next attempt.
 * Changes only *when* the next attempt runs, not how many attempts there are.
 */
export class RetryableError extends Error {
  /** When the next attempt may start, resolved at construction time. */
  readonly retryAt: Date;

  constructor(
    message: string,
    options: { retryAfter?: DurationParam } & ErrorOptions = {},
  ) {
    super(message, options);
    this.name = 'RetryableError';
    this.retryAt = parseDurationToDate(
      options.retryAfter ?? DEFAULT_RETRY_AFTER_SECONDS,
    );
  }
}
