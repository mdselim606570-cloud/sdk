# @typescript/frameworks

Detect which framework a project uses.

Supports Go, h3, Hono, NestJS, Next.js, Node.js, Python, Remix, Ruby, Rust
and RedwoodJS.

## Usage

```ts
import { detectFramework, detectFrameworks } from '@typescript/frameworks';

// All matching frameworks in a directory (defaults to process.cwd())
const all = await detectFrameworks({ cwd: './my-app' });

// The primary framework, or null
const primary = await detectFramework({ cwd: './my-app' });
```

Detection signals:

- **JS frameworks** (h3, Hono, NestJS, Next.js, Remix, RedwoodJS):
  `package.json` dependencies/devDependencies/peerDependencies and
  framework config files (`next.config.*`, `nest-cli.json`, `remix.config.*`,
  `redwood.toml`).
- **Go, Python, Ruby, Rust**: marker files (`go.mod`/`go.work`,
  `pyproject.toml`/`requirements.txt`/…, `Gemfile`/`Rakefile`,
  `Cargo.toml`/`Cargo.lock`).
- **Node.js**: a `package.json` with no more specific framework — the
  baseline fallback.

See `src/frameworks.ts` for the full definition table; each entry lists its
marker files and package names.
