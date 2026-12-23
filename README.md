# KhulnaSoft SDK

SDKs for [KhulnaSoft](https://khulnasoft.com) APIs — object storage, runtime cache,
OIDC tokens, drives, sandboxes, functions, and schedules — in three languages.

| Directory | Contents |
|---|---|
| [`go/`](go/README.md) | Go SDK modules (`blob`, `cache`, `functions`, `oidc`, `schedules`) |
| [`python/`](python/README.md) | Python SDK packages (uv workspace with multiple distributions) |
| [`rust/`](rust/README.md) | Rust SDK crates (`khulnasoft`, `khulnasoft-blob`, `khulnasoft-cache`, `khulnasoft-core`, `khulnasoft-drives`, `khulnasoft-oidc`, `khulnasoft-sandbox`) |
| [`typescript/`](typescript/README.md) | TypeScript SDK packages (`@khulnasoft/*`, pnpm workspace) |
| [`scripts/`](scripts/) | Repo-wide build, check, test, and bootstrap scripts |

## Development

Prerequisites: `make` and a shell with `bash`.

```bash
make bootstrap   # install toolchains (Go, Rust, uv, Node)
make doctor      # verify required tools
make setup       # install dependencies for all languages
make check       # lint/typecheck/test every language
make test        # run test suites for every language
make build       # build every language
make qa          # full local gate: checks + build
```

Per-language entry points are also available: `make go-check`,
`make rust-check`, `make python-check`, `make typescript-check`,
`make build-go`. See `make help` for the full list.

## CI

GitHub Actions workflows in [`.github/workflows/`](.github/workflows/) run the
per-language checks on pull requests and releases. Dependabot, PR templates,
and reusable setup actions live alongside them in `.github/`.

## License

Each language directory carries its own `LICENSE` file.
