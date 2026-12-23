type DebugFn = (formatter: unknown, ...args: unknown[]) => void;

function enabled(namespace: string): boolean {
  const debugEnv = process.env.DEBUG;
  if (!debugEnv) return false;
  return debugEnv
    .split(',')
    .map((part) => part.trim())
    .some((part) => {
      if (part === '*') return true;
      if (part.endsWith('*')) return namespace.startsWith(part.slice(0, -1));
      return namespace === part;
    });
}

/**
 * Create a namespaced debug logger writing to stderr when the `DEBUG`
 * environment variable matches the namespace (`DEBUG=build-utils:*`,
 * `DEBUG=*`, or a comma-separated list). Modeled on the `debug` package.
 */
export function createDebug(namespace: string): DebugFn {
  const isEnabled = enabled(namespace);
  return (formatter: unknown, ...args: unknown[]) => {
    if (!isEnabled) return;
    const message =
      typeof formatter === 'string'
        ? formatter.replace(/%[sdjifoO%]/g, () => String(args.shift() ?? ''))
        : String(formatter);
    process.stderr.write(`[${namespace}] ${message}\n`);
  };
}
