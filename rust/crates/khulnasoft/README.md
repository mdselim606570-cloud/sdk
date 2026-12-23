# khulnasoft

The KhulnaSoft SDK for Rust: one dependency, each service behind a cargo feature,
so builds only compile what they use.

> **Experimental alpha.** This SDK is in early development and is published
> only as alpha prereleases (`0.1.0-alpha.N`). Any release, including the next
> alpha, may change the API or behaviour incompatibly, and it is not yet
> recommended for production use. Cargo can update between alpha releases, so
> pin an exact version (`=0.1.0-alpha.N`) and read the
> [release notes](https://github.com/khulnasoft/sdk/releases) before
> upgrading. Report problems in [GitHub issues](https://github.com/khulnasoft/sdk/issues).

| Feature | Default | Service |
|---|---|---|
| `blob` | yes | [KhulnaSoft Blob](https://docs.rs/khulnasoft-blob) object storage |
| `drives` | | KhulnaSoft Drives: persistent filesystems that sandboxes mount |
| `oidc` | | [KhulnaSoft OIDC](https://khulnasoft.com/docs/oidc) token exchange |
| `sandbox` | | KhulnaSoft Sandbox: isolated microVMs for running untrusted code |

```rust,no_run
# async fn run() -> khulnasoft::blob::Result<()> {
let ctx = khulnasoft::core::Context::from_env()?; // shared by every SDK client
let blob = khulnasoft::blob::BlobClient::new(&ctx)?;
blob.put("hello.txt", "hello").send().await?;
# Ok(()) }
```

TLS, compression and protocol features are forwarded to
[`khulnasoft-core`](https://docs.rs/khulnasoft-core). Minimum supported Rust version:
1.88. Licensed under the [Apache License, Version 2.0](LICENSE).
