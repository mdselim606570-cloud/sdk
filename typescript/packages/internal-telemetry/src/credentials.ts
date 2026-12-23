/** Credentials extraction for telemetry attribution. */

export interface ExtractedCredentials {
  userId?: string;
  teamId?: string;
  projectId?: string;
}

export interface CredentialSources {
  env?: NodeJS.ProcessEnv;
}

/** Decode a JWT payload without verification (telemetry only). */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = parts[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const parsed: unknown = JSON.parse(json);
    return typeof parsed === 'object' && parsed !== null
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/**
 * Extract user/team/project ids. Priority: explicit params → env vars
 * (`KHULNASOFT_PROJECT_ID`, `KHULNASOFT_TEAM_ID`, `KHULNASOFT_USER_ID`) →
 * OIDC token payload claims.
 */
export function extractCredentials(
  options: {
    token?: string;
    teamId?: string;
    projectId?: string;
    userId?: string;
  } = {},
  sources: CredentialSources = {},
): ExtractedCredentials {
  const env = sources.env ?? process.env;
  const result: ExtractedCredentials = {};

  let userId = options.userId ?? str(env.KHULNASOFT_USER_ID);
  let teamId = options.teamId ?? str(env.KHULNASOFT_TEAM_ID);
  let projectId = options.projectId ?? str(env.KHULNASOFT_PROJECT_ID);

  if (options.token !== undefined) {
    const payload = decodeJwtPayload(options.token);
    if (payload !== null) {
      projectId ??= str(payload.project_id) ?? str(payload.projectId);
      teamId ??=
        str(payload.owner_id) ?? str(payload.ownerId) ?? str(payload.team_id);
      userId ??= str(payload.user_id) ?? str(payload.userId) ?? str(payload.sub);
    }
  }

  if (userId !== undefined) result.userId = userId;
  if (teamId !== undefined) result.teamId = teamId;
  if (projectId !== undefined) result.projectId = projectId;
  return result;
}
