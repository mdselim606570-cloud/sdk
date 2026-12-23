import { getHeader, getHeaders } from '@khulnasoft/headers';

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

/** All request headers as a plain object (re-export for convenience). */
export { getHeaders };
