/**
 * Clone an environment map. Defaults to `process.env`.
 */
export function cloneEnv(
  env: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  return { ...env };
}

/** Read an env var, returning `undefined` when unset or empty. */
export function getEnv(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

/** Read an env var as a `URL`, throwing when unset or invalid. */
export function getEnvAsUrl(name: string): URL | undefined {
  const value = getEnv(name);
  if (value === undefined) return undefined;
  return new URL(value);
}

/** Read an env var as a `URL`, throwing when unset or invalid. */
export function getEnvAsUrlOrThrow(name: string): URL {
  const url = getEnvAsUrl(name);
  if (url === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return url;
}
