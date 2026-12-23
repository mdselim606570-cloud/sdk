//! The Khulnasoft SDK for Rust.
//!
//! One dependency with each service behind a cargo feature, so builds only
//! compile what they use. This crate only re-exports the service crates.
//!
//! <div class="warning">
//!
//! **Experimental alpha.** This SDK is in early development and is published
//! only as alpha prereleases (`0.1.0-alpha.N`). Any release, including the next
//! alpha, may change the API or behaviour incompatibly, and it is not yet
//! recommended for production use. Cargo can update between alpha releases, so
//! pin an exact version (`=0.1.0-alpha.N`) and read the
//! [release notes](https://github.com/khulnasoft/sdk/releases) before
//! upgrading. Report problems in [GitHub issues](https://github.com/khulnasoft/sdk/issues).
//!
//! </div>
//!
//! | Feature | Default | Service |
//! |---|---|---|
//! | `blob` | yes | [`blob`]: Khulnasoft Blob object storage (`khulnasoft-blob`) |
//! | `cache` | | `cache`: Khulnasoft Runtime Cache, a key-value cache for functions and builds (`khulnasoft-cache`) |
//! | `drives` | | `drives`: Khulnasoft Drives, persistent filesystems for sandboxes (`khulnasoft-drives`) |
//! | `oidc` | | `oidc`: exchanging Khulnasoft OIDC tokens for other audiences (`khulnasoft-oidc`) |
//! | `sandbox` | | `sandbox`: Khulnasoft Sandbox, isolated microVMs (`khulnasoft-sandbox`) |
//!
//! TLS, compression and protocol features (`rustls-aws-lc-rs`, `rustls-ring`,
//! `native-roots`, `webpki-roots`, `compression`, `http2`, `hickory-dns`,
//! `system-proxy`) are forwarded to `khulnasoft-core`.
//!
//! Turning off default features also turns off TLS: enable `rustls-aws-lc-rs`
//! or `rustls-ring`, plus `native-roots` and/or `webpki-roots` for trusted
//! roots, or pass your own TLS-capable client to
//! [`ContextBuilder::http_client`](khulnasoft_core::context::ContextBuilder::http_client).
//!
//! ```no_run
//! # #[cfg(feature = "blob")]
//! # async fn run() -> khulnasoft::blob::Result<()> {
//! let ctx = khulnasoft::core::Context::from_env()?; // shared by every SDK client
//! let blob = khulnasoft::blob::BlobClient::new(&ctx)?;
//! blob.put("hello.txt", "hello").send().await?;
//! # Ok(()) }
//! ```
#![cfg_attr(docsrs, feature(doc_cfg))]

/// Shared plumbing: TLS, retries, tokens and connection pools.
pub use khulnasoft_core as core;

/// Khulnasoft Blob object storage.
#[cfg(feature = "blob")]
pub use khulnasoft_blob as blob;

/// Khulnasoft Runtime Cache: a key-value cache shared by functions and builds.
#[cfg(feature = "cache")]
pub use khulnasoft_cache as cache;

/// Khulnasoft Drives: persistent filesystems that sandboxes mount.
#[cfg(feature = "drives")]
pub use khulnasoft_drives as drives;

/// Khulnasoft OIDC: exchanging tokens for other audiences.
#[cfg(feature = "oidc")]
pub use khulnasoft_oidc as oidc;

/// Khulnasoft Sandbox: isolated microVMs for running untrusted code.
#[cfg(feature = "sandbox")]
pub use khulnasoft_sandbox as sandbox;

/// The README's examples compile.
#[cfg(all(doctest, feature = "blob"))]
#[doc = include_str!("../README.md")]
struct ReadmeDoctests;
