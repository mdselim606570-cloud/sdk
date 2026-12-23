# @typescript/cli

CLI utilities: argument parsing, colored output, spinners, and help text.

## Usage

```ts
import { parseArgs, formatHelp, withSpinner, bold, green } from '@typescript/cli';

const { values, positionals } = parseArgs(process.argv.slice(2), {
  options: {
    name: { type: 'string', short: 'n' },
    watch: { type: 'boolean', short: 'w' },
  },
});

console.log(formatHelp({ name: 'mycli', sections: [...] }));
await withSpinner({ text: 'Deploying' }, () => deploy());
```
