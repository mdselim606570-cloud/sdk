import { describe, expect, it } from 'vitest';

import { parseArgs } from './args.js';
import { formatHelp, helpFromArgsConfig } from './help.js';

describe('parseArgs', () => {
  const config = {
    options: {
      name: { type: 'string' as const, short: 'n' },
      watch: { type: 'boolean' as const, short: 'w' },
      tag: { type: 'string' as const, multiple: true },
    },
    allowPositionals: true,
  };

  it('parses options, shorts and positionals', () => {
    const { values, positionals } = parseArgs(
      ['-n', 'app', '--watch', 'src', 'extra'],
      config,
    );
    expect(values.name).toBe('app');
    expect(values.watch).toBe(true);
    expect(positionals).toEqual(['src', 'extra']);
  });

  it('parses multiple values and defaults', () => {
    const { values } = parseArgs(['--tag', 'a', '--tag', 'b'], {
      options: {
        tag: { type: 'string', multiple: true, default: [] },
        env: { type: 'string', default: 'dev' },
      },
    });
    expect(values.tag).toEqual(['a', 'b']);
    expect(values.env).toBe('dev');
  });
});

describe('formatHelp', () => {
  it('renders usage and aligned options', () => {
    const text = formatHelp({
      name: 'mycli',
      description: 'Does things',
      sections: [
        {
          title: 'Options',
          options: [
            { name: 'name', short: 'n', description: 'App name', type: 'string' },
            { name: 'watch', short: 'w', description: 'Watch mode', type: 'boolean', required: true },
          ],
        },
      ],
    });
    expect(text).toContain('mycli');
    expect(text).toContain('Usage: mycli [options]');
    expect(text).toContain('-n, --name <value>');
    expect(text).toContain('(required)');
  });

  it('helpFromArgsConfig maps option config', () => {
    const section = helpFromArgsConfig({
      options: { out: { type: 'string', short: 'o' } },
    });
    expect(section.options[0]).toMatchObject({ name: 'out', short: 'o' });
  });
});
