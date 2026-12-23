# khulnasoft-core

Shared plumbing for the [KhulnaSoft Rust SDKs](https://github.com/khulnasoft/sdk):
connection pools with portable TLS defaults, retries with backoff, zeroizing
credentials and error types.

> **Experimental alpha.** This SDK is in early development and is published
> only as alpha prereleases (`0.1.0-alpha.N`). Any release, including the next
> alpha, may change the API or behaviour incompatibly, and it is not yet
> recommended for production use. Cargo can update between alpha releases, so
> pin an exact version (`=0.1.0-alpha.N`) and read the
> [release notes](https://github.com/khulnasoft/sdk/releases) before
> upgrading. Report problems in [GitHub issues](https://github.com/khulnasoft/sdk/issues).

Most applications use a service crate such as
[`khulnasoft-blob`](https://crates.io/crates/khulnasoft-blob) (or the
[`khulnasoft`](https://crates.io/crates/khulnasoft) facade) and never depend on this
crate directly. See the [API documentation](https://docs.rs/khulnasoft-core) for
its features (TLS providers, root stores, compression, HTTP/2, DNS, proxies).

Minimum supported Rust version: 1.88. Licensed under the [Apache License, Version 2.0](LICENSE).
