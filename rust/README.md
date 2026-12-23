# khulnasoft-rs

Rust SDKs for [Khulnasoft](https://khulnasoft.com) services. They behave like Khulnasoft's
other SDKs on the wire, with idiomatic Rust interfaces, and build into
portable static binaries.

> **Experimental alpha.** This SDK is in early development and is published
> only as alpha prereleases (`0.1.0-alpha.N`). Any release, including the next
> alpha, may change the API or behaviour incompatibly, and it is not yet
> recommended for production use. Cargo can update between alpha releases, so
> pin an exact version (`=0.1.0-alpha.N`) and read the
> [release notes](https://github.com/khulnasoft/sdk/releases) before
> upgrading. Report problems in [GitHub issues](https://github.com/khulnasoft/sdk/issues).

| Crate | |
|---|---|
| [`khulnasoft`](crates/khulnasoft) | One dependency with each service behind a cargo feature |
| [`khulnasoft-blob`](crates/khulnasoft-blob) | [Khulnasoft Blob](https://khulnasoft.com/docs/khulnasoft-blob) object storage |
| [`khulnasoft-drives`](crates/khulnasoft-drives) | Khulnasoft Drives: persistent filesystems that sandboxes mount |
| [`khulnasoft-sandbox`](crates/khulnasoft-sandbox) | [Khulnasoft Sandbox](https://khulnasoft.com/docs/khulnasoft-sandbox): isolated microVMs for running untrusted code |
| [`khulnasoft-core`](crates/khulnasoft-core) | Shared HTTP, TLS, retry, credential and error plumbing |
| [`khulnasoft-cache`](crates/khulnasoft-cache) | [Khulnasoft Runtime Cache](https://khulnasoft.com/docs/runtime-cache): a key-value cache shared by functions and builds |
| [`khulnasoft-oidc`](crates/khulnasoft-oidc) | Exchanging [Khulnasoft OIDC](https://khulnasoft.com/docs/oidc) tokens for other audiences |

Start with [`khulnasoft-blob`](crates/khulnasoft-blob/README.md) and its
[examples](crates/khulnasoft-blob/examples).

## Development

Design notes, decisions and test specifications live in [`lat.md/`](lat.md);
the checks CI runs are listed in [`lat.md/dev-process.md`](lat.md/dev-process.md).
See [Contributing](CONTRIBUTING.md) for PR conventions: **breaking changes need
`!` in the PR title and a migration note**. The [release guide](CONTRIBUTING.md#releases)
covers automated alpha releases, explicit stable promotion and the repository
setup required to enable publishing.

Licensed under the [Apache License, Version 2.0](LICENSE).
