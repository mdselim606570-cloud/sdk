import { parseArgs as nodeParseArgs } from 'node:util';

export interface CliOptionConfig {
  type: 'string' | 'boolean';
  short?: string;
  multiple?: boolean;
  default?: string | boolean | string[];
}

export interface CliArgsConfig {
  options: Record<string, CliOptionConfig>;
  allowPositionals?: boolean;
}

export interface ParsedArgs {
  values: Record<string, string | boolean | (string | boolean)[] | undefined>;
  positionals: string[];
}

/**
 * Parse `process.argv`-style args (`argv.slice(2)`) using `node:util`'s
 * `parseArgs` with a simplified config shape.
 */
export function parseArgs(
  argv: string[],
  config: CliArgsConfig,
): ParsedArgs {
  const options = Object.fromEntries(
    Object.entries(config.options).map(([name, opt]) => {
      const entry: {
        type: 'string' | 'boolean';
        short?: string;
        multiple?: boolean;
        default?: string | boolean | string[];
      } = { type: opt.type };
      if (opt.short !== undefined) entry.short = opt.short;
      if (opt.multiple !== undefined) entry.multiple = opt.multiple;
      if (opt.default !== undefined) entry.default = opt.default;
      return [name, entry];
    }),
  );

  const { values, positionals } = nodeParseArgs({
    args: argv,
    options,
    allowPositionals: config.allowPositionals ?? true,
    strict: true,
  });
  return { values, positionals };
}

/** Convenience: parse `process.argv.slice(2)`. */
export function parseProcessArgs(config: CliArgsConfig): ParsedArgs {
  return parseArgs(process.argv.slice(2), config);
}
