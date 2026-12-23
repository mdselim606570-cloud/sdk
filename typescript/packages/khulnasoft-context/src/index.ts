import { getHeader, getHeaders, getRequestContext } from '@khulnasoft/headers';

/** Runtime environment variables and metadata. */
export interface Env {
  /** All environment variables (process.env snapshot). */
  readonly vars: Readonly<Record<string, string | undefined>>;
  /** Deployment region if known. */
  readonly region?: string;
}

let cachedEnv: Env | null = null;

/** Get the current environment. Cached after first call. */
export function getEnv(): Env {
  if (cachedEnv === null) {
    const env: { vars: Record<string, string | undefined>; region?: string } = {
      vars: { ...process.env },
    };
    const region = process.env.KHULNASOFT_REGION;
    if (region !== undefined) env.region = region;
    cachedEnv = env;
  }
  return cachedEnv;
}

/** Read an env var by name. */
export function envVar(name: string): string | undefined {
  return getEnv().vars[name];
}

/** Read a request header or env var fallback. */
export function contextValue(name: string): string | undefined {
  return getHeader(name) ?? envVar(name);
}

/**
 * Keep the current invocation alive until `promise` settles. The response
 * may be sent first; completion is bounded by the function's max duration.
 * Outside an invocation context the promise's rejection is swallowed to
 * preserve no-op semantics.
 */
export function waitUntil(promise: Promise<unknown>): void {
  const callback = getRequestContext()?.waitUntil;
  if (callback !== undefined) {
    callback(promise);
  } else {
    void promise.catch(() => {});
  }
}

/** Return the current invocation deadline, if the runtime provides one. */
export function getDeadline(): Date | null {
  const ctx = getRequestContext()?.deadline;
  if (ctx instanceof Date) return ctx;
  if (typeof ctx === 'number') return new Date(ctx);
  const envDeadline = process.env.KHULNASOFT_DEADLINE;
  if (envDeadline !== undefined) {
    const parsed = new Date(envDeadline);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
}

interface MetricSender {
  (name: string, value: number, tags?: Record<string, string>): void;
}

const METRIC_HOOK = '__khulnasoft_send_metric__';

/**
 * Report a custom metric for the current invocation. Dispatches to the
 * runtime's metric hook when present; silently no-ops otherwise.
 */
export function metric(
  name: string,
  value: number,
  tags?: Record<string, string>,
): void {
  const sender = (globalThis as Record<string, unknown>)[METRIC_HOOK] as
    | MetricSender
    | undefined;
  if (typeof sender !== 'function') return;
  try {
    if (tags !== undefined) sender(name, value, tags);
    else sender(name, value);
  } catch {
    // Metrics must never break the host function.
  }
}

// Re-exports matching the Python `khulnasoft-context` surface.
export {
  geolocation,
  getHeader,
  getHeaders,
  getRequestContext,
  ipAddress,
  setHeaders,
  withHeaders,
} from '@khulnasoft/headers';
export type { Geo, HeaderMap, RequestHeaders } from '@khulnasoft/headers';
export {
  getCache,
  invalidateByTag,
  MemoryRuntimeCache,
} from '@khulnasoft/cache';
export type {
  CacheGetOptions,
  CacheSetOptions,
  RuntimeCache,
} from '@khulnasoft/cache';
