/** Options shared by all SDK error classes. */
export interface ErrorOptions {
  /** Machine-readable error code, e.g. `BUILD_UTILS_FILE_NOT_FOUND`. */
  code?: string;
  /** Documentation or troubleshooting link shown to users. */
  link?: string;
  /** Build log output captured when the error occurred. */
  buildLog?: string[];
  /** Underlying cause. */
  cause?: unknown;
}

/**
 * Base class for all `@typescript/*` errors. Carries a stable `code`,
 * an optional docs `link`, captured `buildLog` lines and the original
 * `cause`. Inspired by Vercel's `@vercel/error-utils`.
 */
export class SdkError extends Error {
  readonly code: string | undefined;
  readonly link: string | undefined;
  readonly buildLog: string[] | undefined;

  constructor(message: string, options: ErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.code = options.code;
    this.link = options.link;
    this.buildLog = options.buildLog;
  }
}

/** Error thrown for invalid user input or configuration. */
export class ValidationError extends SdkError {
  constructor(message: string, options: ErrorOptions = {}) {
    super(message, { code: options.code ?? 'VALIDATION_ERROR', ...options });
  }
}

/** Error thrown when a required file or directory is missing. */
export class NotFoundError extends SdkError {
  constructor(message: string, options: ErrorOptions = {}) {
    super(message, { code: options.code ?? 'NOT_FOUND', ...options });
  }
}

/** Error thrown when an external command or tool fails. */
export class CommandError extends SdkError {
  readonly command: string | undefined;
  readonly exitCode: number | undefined;

  constructor(
    message: string,
    options: ErrorOptions & { command?: string; exitCode?: number } = {},
  ) {
    super(message, options);
    this.command = options.command;
    this.exitCode = options.exitCode;
  }
}

/** Narrow an unknown value to an `Error`. */
export function isError(value: unknown): value is Error {
  return value instanceof Error;
}

/** Read the `code` of an unknown error value, if present. */
export function errorCode(value: unknown): string | undefined {
  if (typeof value === 'object' && value !== null && 'code' in value) {
    const code = (value as { code: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

/** Render an unknown thrown value as a single-line message. */
export function errorMessage(value: unknown): string {
  if (value instanceof Error) return value.message;
  return String(value);
}
