# KhulnaSoft TypeScript SDK

TypeScript SDKs for KhulnaSoft services, published as `@khulnasoft/*` packages
in a pnpm workspace.

## Packages

| Package | Service |
|---|---|
| `@khulnasoft/blob` | Blob object storage |
| `@khulnasoft/cache` | Runtime Cache key-value store |
| `@khulnasoft/connect` | Connect |
| `@khulnasoft/context` | Request context |
| `@khulnasoft/cron` | Cron schedules |
| `@khulnasoft/drives` | Drives persistent filesystems |
| `@khulnasoft/headers` | Request headers |
| `@khulnasoft/oidc` | OIDC tokens |
| `@khulnasoft/passport` | Passport |
| `@khulnasoft/platform` | Platform APIs |
| `@khulnasoft/proxy` | Proxy |
| `@khulnasoft/queue` | Queue |
| `@khulnasoft/sandbox` | Sandbox isolated microVMs |
| `@khulnasoft/schedules` | Schedules |
| `@khulnasoft/workflow` | Workflow |
| `@khulnasoft/khulnasoft` | Umbrella package depending on all of the above |

`@khulnasoft/internal-core` and `@khulnasoft/internal-telemetry` are private
workspace packages.

## Tooling packages

| Package | Purpose |
|---|---|
| `@typescript/build-utils` | Build utilities |
| `@typescript/cli` | CLI utilities |
| `@typescript/edge` | Edge runtime utilities |
| `@typescript/error-utils` | Error handling utilities |
| `@typescript/frameworks` | Framework integrations |
| `@typescript/native` | Native bindings |

## Development

Requires Node.js 22 (`.nvmrc`; `engines: >=20`) and pnpm (via corepack).

```bash
corepack enable
pnpm install

pnpm check       # lint + typecheck + test
pnpm build       # tsup build for every package
pnpm test        # vitest for every package
pnpm typecheck   # tsc --noEmit for every package
pnpm lint        # eslint
```

Repo-level orchestration lives in the root `Makefile`/`scripts/`:
`make typescript-check`, `make check`, `make test`, `make build`.
