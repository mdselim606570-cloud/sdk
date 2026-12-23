import { AsyncLocalStorage } from 'node:async_hooks';

/** Request header snapshot stored in async context. */
export type HeaderMap = Readonly<Record<string, string>>;

export interface RequestHeaders {
  headers: HeaderMap;
  /** Client IP if known. */
  ipAddress?: string;
  /** Geolocation if known. */
  geo?: {
    country?: string;
    region?: string;
    city?: string;
    latitude?: string;
    longitude?: string;
  };
}

const storage = new AsyncLocalStorage<RequestHeaders>();

/** Run `fn` with the given request headers in async context. */
export function withHeaders<T>(
  headers: HeaderMap | RequestHeaders,
  fn: () => T,
): T {
  const ctx: RequestHeaders =
    'headers' in headers
      ? (headers as RequestHeaders)
      : { headers: headers as HeaderMap };
  return storage.run(ctx, fn);
}

/** Set/replace headers for the current async context (mutates store). */
export function setHeaders(headers: HeaderMap): void {
  const ctx = storage.getStore();
  if (ctx) {
    (ctx as { headers: HeaderMap }).headers = headers;
  }
}

/** Get headers for the current request context, or `{}`. */
export function getHeaders(): HeaderMap {
  return storage.getStore()?.headers ?? {};
}

/** Get a single header value (case-insensitive). */
export function getHeader(name: string): string | undefined {
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(getHeaders())) {
    if (key.toLowerCase() === lower) return value;
  }
  return undefined;
}

export interface Geo {
  country?: string;
  region?: string;
  city?: string;
  latitude?: string;
  longitude?: string;
}

/** Get geolocation from request headers (Vercel/Cloudflare conventions). */
export function geolocation(): Geo {
  return storage.getStore()?.geo ?? {};
}

/** Get client IP from request context. */
export function ipAddress(): string | undefined {
  return storage.getStore()?.ipAddress;
}
