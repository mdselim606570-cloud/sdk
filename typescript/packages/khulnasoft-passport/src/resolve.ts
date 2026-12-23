import type { TokenSource } from './models.js';

export interface ResolvedToken {
  token: string;
  source: TokenSource;
}

function header(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string | undefined {
  if (headers === undefined) return undefined;
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) {
      return Array.isArray(value) ? value[0] : value;
    }
  }
  return undefined;
}

function bearerToken(
  headers: Record<string, string | string[] | undefined> | undefined,
): string | undefined {
  const value = header(headers, 'authorization');
  if (value === undefined) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(value.trim());
  return match?.[1];
}

function cookieToken(
  cookies: Record<string, string> | undefined,
  headers: Record<string, string | string[] | undefined> | undefined,
): string | undefined {
  const direct = cookies?.['__Host-khulnasoft-passport'];
  if (direct !== undefined) return direct;
  const cookieHeader = header(headers, 'cookie');
  if (cookieHeader === undefined) return undefined;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === '__Host-khulnasoft-passport') {
      return part.slice(eq + 1).trim();
    }
  }
  return undefined;
}

/**
 * Extract a Passport bearer token from request headers/cookies.
 * Priority: Authorization header → cookie → body/query (caller-supplied).
 */
export function resolveToken(options: {
  headers?: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string>;
  bodyToken?: string;
  queryToken?: string;
}): ResolvedToken | null {
  const bearer = bearerToken(options.headers);
  if (bearer !== undefined) return { token: bearer, source: 'header' };
  const cookie = cookieToken(options.cookies, options.headers);
  if (cookie !== undefined) return { token: cookie, source: 'cookie' };
  if (options.bodyToken !== undefined) {
    return { token: options.bodyToken, source: 'body' };
  }
  if (options.queryToken !== undefined) {
    return { token: options.queryToken, source: 'query' };
  }
  return null;
}
