import { KhulnasoftClient } from '@khulnasoft/internal-core';

export interface OidcCredentials {
  token: string;
  expiresAt?: number;
}

export interface GetCredentialsOptions {
  /** Explicit token; falls back to `KHULNASOFT_OIDC_TOKEN` env var. */
  token?: string;
}

/** Decode a JWT payload (no verification — for claims inspection only). */
export function decodeOidcPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = parts[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const parsed: unknown = JSON.parse(
      Buffer.from(padded, 'base64').toString('utf8'),
    );
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Resolve OIDC credentials from options or environment. */
export function getCredentials(
  options: GetCredentialsOptions = {},
): OidcCredentials {
  const token = options.token ?? process.env.KHULNASOFT_OIDC_TOKEN;
  if (token === undefined || token === '') {
    throw new Error(
      'No OIDC token available; set KHULNASOFT_OIDC_TOKEN or pass { token }',
    );
  }
  const credentials: OidcCredentials = { token };
  const payload = decodeOidcPayload(token);
  const exp = payload?.exp;
  if (typeof exp === 'number') credentials.expiresAt = exp * 1000;
  return credentials;
}

export interface VerifyOptions {
  /** Expected audience. */
  audience?: string;
  /** JWKS endpoint or static key set for verification. */
  jwksUri?: string;
}

/**
 * Verify an OIDC token's signature and claims. Requires a verifier
 * implementation; this SDK ships the decode/claims helpers and delegates
 * cryptographic verification to the runtime (e.g. `jose` in userland).
 */
export async function verifyToken(
  _token: string,
  _options: VerifyOptions = {},
): Promise<Record<string, unknown>> {
  throw new Error(
    'verifyToken requires a JWT verifier; decode claims with decodeOidcPayload instead',
  );
}

export interface OidcClientOptions {
  token?: string;
  client?: KhulnasoftClient;
}

/** OIDC helper client: credentials + authenticated API access. */
export class OidcClient {
  private readonly credentials: OidcCredentials;
  readonly client: KhulnasoftClient;

  constructor(options: OidcClientOptions = {}) {
    const opts: GetCredentialsOptions = {};
    if (options.token !== undefined) opts.token = options.token;
    this.credentials = getCredentials(opts);
    this.client =
      options.client ??
      new KhulnasoftClient({ token: this.credentials.token });
  }

  /** Decoded token claims, or null if undecodable. */
  claims(): Record<string, unknown> | null {
    return decodeOidcPayload(this.credentials.token);
  }

  /** Whether the token is expired (with 30s clock-skew leeway). */
  isExpired(): boolean {
    if (this.credentials.expiresAt === undefined) return false;
    return Date.now() >= this.credentials.expiresAt - 30_000;
  }
}
