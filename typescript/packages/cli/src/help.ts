import type { CliArgsConfig } from './args.js';

export interface HelpOption {
  name: string;
  description: string;
  short?: string;
  required?: boolean;
  type?: 'string' | 'boolean';
}

export interface HelpSection {
  title: string;
  options: HelpOption[];
}

export interface HelpConfig {
  name: string;
  description?: string;
  usage?: string;
  sections?: HelpSection[];
}

function flagText(opt: HelpOption): string {
  const type = opt.type === 'boolean' ? '' : ' <value>';
  const long = `--${opt.name}${type}`;
  return opt.short ? `-${opt.short}, ${long}` : long;
}

/** Generate a `--help` text block for a CLI command. */
export function formatHelp(config: HelpConfig): string {
  const lines: string[] = [];
  lines.push(config.name);
  if (config.description) lines.push('', config.description);
  lines.push('', `Usage: ${config.usage ?? `${config.name} [options]`}`);

  const sections =
    config.sections ?? [{ title: 'Options', options: [] as HelpOption[] }];

  for (const section of sections) {
    if (section.options.length === 0) continue;
    lines.push('', section.title);
    const width = Math.max(...section.options.map((o) => flagText(o).length));
    for (const opt of section.options) {
      const desc = opt.required
        ? `${opt.description} (required)`
        : opt.description;
      lines.push(`  ${flagText(opt).padEnd(width + 2)}${desc}`);
    }
  }
  return lines.join('\n') + '\n';
}

/** Convert a {@link CliArgsConfig} into a help section. */
export function helpFromArgsConfig(config: CliArgsConfig): HelpSection {
  return {
    title: 'Options',
    options: Object.entries(config.options).map(([name, opt]) => {
      const option: HelpOption = { name, description: '', type: opt.type };
      if (opt.short !== undefined) option.short = opt.short;
      return option;
    }),
  };
}
