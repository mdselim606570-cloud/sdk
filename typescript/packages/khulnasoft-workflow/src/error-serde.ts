import {
  FatalError,
  HookConflictError,
  RemoteError,
  RetryableError,
  StepCancelledError,
} from './errors.js';

export interface ErrorPayload {
  message: string;
  stack?: string;
  cause?: unknown;
  name?: string;
  retryAfter?: number;
  token?: string;
  conflictingRunId?: string;
}

export const ERROR_TAG = 'Error';
export const HOOK_CONFLICT_ERROR_TAG = 'HookConflictError';
export const RETRYABLE_ERROR_TAG = 'RetryableError';

/** Error tags without counterparts here; RemoteError retains their payload. */
export const FOREIGN_ERROR_TAGS = [
  'EvalError',
  'URIError',
  'DOMException',
  'AggregateError',
  'RuntimeDecryptionError',
] as const;

type ErrorCtor = new (message: string) => Error;

function errorStack(value: Error): string | undefined {
  if (typeof value.stack === 'string' && value.stack !== '') {
    return value.stack;
  }
  return undefined;
}

function errorMessage(value: Error): string {
  if (value instanceof RemoteError) return value.message;
  return value.message === '' ? value.name : value.message;
}

function errorPayload(value: Error): ErrorPayload {
  const payload: ErrorPayload = { message: errorMessage(value) };
  const stack = errorStack(value);
  if (stack !== undefined) payload.stack = stack;
  const cause = (value as { cause?: unknown }).cause;
  if (cause !== undefined) payload.cause = cause;
  return payload;
}

function reduceErrorClass(
  cls: ErrorCtor,
  subclasses: boolean,
): (value: unknown) => ErrorPayload | false {
  return (value) => {
    if (!(value instanceof cls)) return false;
    if (!subclasses && Object.getPrototypeOf(value) !== cls.prototype) {
      return false;
    }
    return errorPayload(value);
  };
}

function reduceError(value: unknown): (ErrorPayload & { name: string }) | false {
  if (!(value instanceof Error)) return false;
  const name =
    value instanceof RemoteError ? value.name : (value.constructor.name ?? 'Error');
  return { name, ...errorPayload(value) };
}

function asException(value: unknown): Error {
  if (value instanceof Error) return value;
  return new Error(typeof value === 'string' ? value : String(value));
}

function requireErrorPayload(value: unknown): ErrorPayload {
  const payload = value as ErrorPayload;
  if (
    typeof payload !== 'object' ||
    payload === null ||
    typeof payload.message !== 'string'
  ) {
    throw new Error(`malformed error payload: ${JSON.stringify(value)}`);
  }
  return payload;
}

function applyErrorPayload(exc: Error, payload: ErrorPayload): Error {
  if (typeof payload.stack === 'string') {
    exc.stack = payload.stack;
  }
  if ('cause' in payload) {
    (exc as { cause?: unknown }).cause = asException(payload.cause);
  }
  return exc;
}

function buildError(cls: ErrorCtor, message: string): Error {
  try {
    return new cls(message);
  } catch {
    return new RemoteError(message, { name: cls.name });
  }
}

function reviveErrorClass(cls: ErrorCtor): (value: unknown) => Error {
  return (value) => {
    const payload = requireErrorPayload(value);
    return applyErrorPayload(buildError(cls, payload.message), payload);
  };
}

function reduceHookConflictError(value: unknown): ErrorPayload | false {
  if (!(value instanceof HookConflictError)) return false;
  const payload: ErrorPayload = { ...errorPayload(value), token: value.token };
  if (value.conflictingRunId !== undefined) {
    payload.conflictingRunId = value.conflictingRunId;
  }
  return payload;
}

function reviveHookConflictError(value: unknown): HookConflictError {
  const payload = requireErrorPayload(value);
  const raw = value as ErrorPayload;
  if (typeof raw.token !== 'string') {
    throw new Error(`invalid HookConflictError token: ${JSON.stringify(raw.token)}`);
  }
  if (
    raw.conflictingRunId !== undefined &&
    typeof raw.conflictingRunId !== 'string'
  ) {
    throw new Error(
      `invalid HookConflictError conflictingRunId: ${JSON.stringify(raw.conflictingRunId)}`,
    );
  }
  const exc = new HookConflictError(raw.token, raw.conflictingRunId);
  return applyErrorPayload(exc, payload) as HookConflictError;
}

function reduceRetryableError(value: unknown): ErrorPayload | false {
  if (!(value instanceof RetryableError)) return false;
  return {
    ...errorPayload(value),
    retryAfter: value.retryAt.getTime(),
  };
}

function reviveRetryableError(value: unknown): RetryableError {
  const payload = requireErrorPayload(value);
  const raw = value as ErrorPayload;
  let retryAt: Date | undefined;
  if (typeof raw.retryAfter === 'number' && Number.isFinite(raw.retryAfter)) {
    retryAt = new Date(raw.retryAfter);
    if (Number.isNaN(retryAt.getTime())) {
      throw new Error(`invalid RetryableError retryAfter: ${raw.retryAfter}`);
    }
  } else if (raw.retryAfter !== undefined) {
    throw new Error(`invalid RetryableError retryAfter: ${JSON.stringify(raw.retryAfter)}`);
  }
  const exc = new RetryableError(payload.message, {
    ...(retryAt !== undefined ? { retryAfter: retryAt } : {}),
  });
  return applyErrorPayload(exc, payload) as RetryableError;
}

function reviveForeignError(tag: string): (value: unknown) => RemoteError {
  return (value) => {
    const payload = requireErrorPayload(value);
    const raw = value as ErrorPayload;
    const name = typeof raw.name === 'string' ? raw.name : tag;
    const exc = new RemoteError(payload.message, { name });
    exc.wireTag = tag;
    exc.wirePayload = { ...(value as Record<string, unknown>) };
    return applyErrorPayload(exc, payload) as RemoteError;
  };
}

function reduceForeignError(tag: string): (value: unknown) => ErrorPayload | false {
  return (value) => {
    if (!(value instanceof RemoteError) || value.wireTag !== tag) return false;
    const payload: ErrorPayload = {
      ...(value.wirePayload ?? {}),
      ...errorPayload(value),
    };
    if ((value as { cause?: unknown }).cause === undefined) {
      delete payload.cause;
    }
    if (tag === 'DOMException') payload.name = value.name;
    return payload;
  };
}

function reviveError(value: unknown): Error {
  const payload = requireErrorPayload(value);
  const name = (value as ErrorPayload).name;
  if (typeof name !== 'string') {
    throw new Error(`malformed error payload: ${JSON.stringify(value)}`);
  }
  const ctor = (globalThis as Record<string, unknown>)[name];
  const exc =
    typeof ctor === 'function' &&
    ctor.prototype instanceof Error
      ? buildError(ctor as ErrorCtor, payload.message)
      : new RemoteError(payload.message, { name });
  return applyErrorPayload(exc, payload);
}

const ERROR_CLASS_BY_TAG: [string, ErrorCtor, boolean][] = [
  // Before FatalError, whose reducer claims its subclasses.
  ['StepCancelledError', StepCancelledError, false],
  ['FatalError', FatalError, true],
  ['TypeError', TypeError, false],
  ['SyntaxError', SyntaxError, false],
  ['ReferenceError', ReferenceError, false],
  ['RangeError', RangeError, false],
];

/** devalue reducers for workflow errors; merge after `Instance`. */
export const ERROR_REDUCERS: Record<string, (value: unknown) => unknown> = {
  ...Object.fromEntries(
    ERROR_CLASS_BY_TAG.map(([tag, cls, subclasses]) => [
      tag,
      reduceErrorClass(cls, subclasses),
    ]),
  ),
  [HOOK_CONFLICT_ERROR_TAG]: reduceHookConflictError,
  [RETRYABLE_ERROR_TAG]: reduceRetryableError,
  ...Object.fromEntries(
    FOREIGN_ERROR_TAGS.map((tag) => [tag, reduceForeignError(tag)]),
  ),
  [ERROR_TAG]: reduceError,
};

/** devalue revivers matching {@link ERROR_REDUCERS}. */
export const ERROR_REVIVERS: Record<string, (value: unknown) => unknown> = {
  ...Object.fromEntries(
    ERROR_CLASS_BY_TAG.map(([tag, cls]) => [tag, reviveErrorClass(cls)]),
  ),
  ...Object.fromEntries(
    FOREIGN_ERROR_TAGS.map((tag) => [tag, reviveForeignError(tag)]),
  ),
  [HOOK_CONFLICT_ERROR_TAG]: reviveHookConflictError,
  [RETRYABLE_ERROR_TAG]: reviveRetryableError,
  [ERROR_TAG]: reviveError,
};

/** Decode an error payload as something throwable. */
export function hydrateError(value: unknown): Error {
  if (typeof value === 'string') return new Error(value);
  if (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof (value as { message: unknown }).message === 'string'
  ) {
    return reviveError(value);
  }
  return asException(value);
}
