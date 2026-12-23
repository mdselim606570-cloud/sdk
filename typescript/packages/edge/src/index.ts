/**
 * Edge-runtime request helpers. Uses Web APIs only — no Node builtins —
 * so this package can run in edge runtimes (V8 isolates, workers, etc.).
 */

export interface Geolocation {
  country?: string;
  region?: string;
  city?: string;
  latitude?: string;
  longitude?: string;
}

function headerGet(headers: Headers, name: string): string | undefined {
  const v = headers.get(name);
  return v === null || v === '' ? undefined : v;
}

/** Best-effort client IP from common proxy headers. */
export function ipAddress(request: Request): string | undefined {
  return (
    headerGet(request.headers, 'x-forwarded-for')?.split(',')[0]?.trim() ??
    headerGet(request.headers, 'x-real-ip') ??
    headerGet(request.headers, 'cf-connecting-ip')
  );
}

/** Best-effort geolocation from common CDN headers. */
export function geolocation(request: Request): Geolocation {
  const h = request.headers;
  const geo: Geolocation = {};
  const country = headerGet(h, 'x-vercel-ip-country') ?? headerGet(h, 'cf-ipcountry');
  const region = headerGet(h, 'x-vercel-ip-country-region') ?? headerGet(h, 'cf-region');
  const city = headerGet(h, 'x-vercel-ip-city') ?? headerGet(h, 'cf-ipcity');
  const latitude = headerGet(h, 'x-vercel-ip-latitude');
  const longitude = headerGet(h, 'x-vercel-ip-longitude');
  if (country !== undefined) geo.country = country;
  if (region !== undefined) geo.region = region;
  if (city !== undefined) geo.city = city;
  if (latitude !== undefined) geo.latitude = latitude;
  if (longitude !== undefined) geo.longitude = longitude;
  return geo;
}

/** Minimal ExecutionContext surface (fetch event / scheduled handler). */
export interface EdgeExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException?(): void;
}

/**
 * Register `promise` with the edge execution context so the runtime keeps
 * the isolate alive until it settles. No-op when no context is provided.
 */
export function waitUntil(
  promise: Promise<unknown>,
  ctx?: EdgeExecutionContext,
): void {
  if (ctx) ctx.waitUntil(promise);
  else void promise.catch(() => {});
}

export interface EdgeRequestContext {
  request: Request;
  ip?: string;
  geo: Geolocation;
  waitUntil: (promise: Promise<unknown>) => void;
}

const STORE_KEY = '__khulnasoft_edge_context__';

interface GlobalStore {
  [STORE_KEY]?: EdgeRequestContext;
}

/** Set the request context for the current async scope (module-level store). */
export function setRequestContext(ctx: EdgeRequestContext): void {
  (globalThis as unknown as GlobalStore)[STORE_KEY] = ctx;
}

/** Get the current request context, if set. */
export function getRequestContext(): EdgeRequestContext | undefined {
  return (globalThis as unknown as GlobalStore)[STORE_KEY];
}

/** Clear the current request context. */
export function clearRequestContext(): void {
  delete (globalThis as unknown as GlobalStore)[STORE_KEY];
}

export interface EdgeRequestInfo {
  ip?: string;
  geo: Geolocation;
}

/** Convenience: build `ip`/`geo` info from a `Request`. */
export function getRequestInfo(request: Request): EdgeRequestInfo {
  const geo = geolocation(request);
  const ip = ipAddress(request);
  const info: EdgeRequestInfo = { geo };
  if (ip !== undefined) info.ip = ip;
  return info;
}
