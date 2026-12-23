import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

/** Passport identity models. */
export interface Identity {
  id: string;
  email?: string;
  name?: string;
  /** Development/local identity marker. */
  isLocal?: boolean;
}

export interface PassportSession {
  identity: Identity;
  token?: string;
  expiresAt?: string;
}

export interface ResolveIdentityOptions {
  /** Explicit identity; falls back to env `KHULNASOFT_LOCAL_IDENTITY`. */
  identity?: Identity;
  /** Bearer token to resolve server-side. */
  token?: string;
}

/** Local development identity used when no credentials are configured. */
export function localIdentity(
  overrides: Partial<Identity> = {},
): Identity {
  return {
    id: 'local-dev',
    email: 'dev@localhost',
    name: 'Local Developer',
    isLocal: true,
    ...overrides,
  };
}

/** Resolve the current identity from options, env, or local fallback. */
export function resolveIdentity(
  options: ResolveIdentityOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Identity {
  if (options.identity !== undefined) return options.identity;
  const local = env.KHULNASOFT_LOCAL_IDENTITY;
  if (local !== undefined && local !== '0' && local !== 'false') {
    return localIdentity({ id: local });
  }
  return localIdentity();
}

export interface PassportClientOptions extends ClientOptions {
  identity?: Identity;
}

/** Passport client: resolves and caches the caller's identity. */
export class PassportClient {
  private readonly http: KhulnasoftClient;
  private readonly identity: Identity;

  constructor(options: PassportClientOptions = {}) {
    const idOpts: ResolveIdentityOptions = {};
    if (options.identity !== undefined) idOpts.identity = options.identity;
    this.identity = resolveIdentity(idOpts);
    const clientOpts: ClientOptions = {};
    if (options.token !== undefined) clientOpts.token = options.token;
    if (options.baseUrl !== undefined) clientOpts.baseUrl = options.baseUrl;
    if (options.fetchImpl !== undefined) clientOpts.fetchImpl = options.fetchImpl;
    this.http = new KhulnasoftClient(clientOpts);
  }

  /** The resolved identity for this client. */
  whoami(): Identity {
    return this.identity;
  }

  /** Fetch the server-side session for the configured token. */
  async session(): Promise<PassportSession> {
    return this.http.get<PassportSession>('/v1/passport/session');
  }
}

export * from './models.js';
export { resolveToken } from './resolve.js';
export type { ResolvedToken } from './resolve.js';
