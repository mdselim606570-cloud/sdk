//! Khulnasoft Drives: named persistent filesystems that belong to one project
//! and one region, and mount into Khulnasoft Sandboxes.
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
//! ```no_run
//! # async fn run() -> khulnasoft_drives::Result<()> {
//! use khulnasoft_drives::khulnasoft_core::Context;
//! use khulnasoft_drives::{DriveClient, SortBy, SortOrder};
//!
//! let ctx = Context::from_env()?; // once, shared by every SDK client
//! let drives = DriveClient::new(&ctx)?;
//!
//! // Get or create a Drive by its project-local name.
//! let cache = drives
//!     .get_or_create("cache")
//!     .region("sfo1")
//!     .max_size_bytes(10 << 30)
//!     .await?;
//! println!("{} created: {}", cache.drive.id, cache.created);
//!
//! // Look one up by name or id; a missing Drive is a 404.
//! let cache = drives.get("cache").await?;
//!
//! // Fork its committed data into an independent Drive.
//! let fork = drives.fork(&cache.name, "cache-fork").await?;
//! assert_eq!(fork.parent_drive_id.as_deref(), Some(cache.id.as_str()));
//!
//! // List every Drive, fetching pages as needed (or `.pages()` for pages).
//! let mut all = drives.list().sort(SortBy::Name, SortOrder::Asc).drives();
//! while let Some(drive) = all.next_item().await {
//!     let drive = drive?;
//!     println!("{} in {}", drive.name, drive.region);
//! }
//!
//! // Delete by name; a Drive must be unmounted first.
//! drives.delete(&fork.name).await?;
//! # Ok(()) }
//! ```
//!
//! # Credentials
//!
//! Requests use the context's Khulnasoft OIDC token, for the project and team it
//! names, or `KHULNASOFT_TOKEN` with `KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID`;
//! see [`credentials`]. Drives always belong to the project the credentials
//! are for. In a request handler, use the request's context with
//! [`DriveClient::with_context`] so its `x-khulnasoft-oidc-token` is sent.
//!
//! # Regions
//!
//! A Drive created without a region is placed by the API.
//! [`get_or_create`](DriveClient::get_or_create)`.region(..)`, or a client
//! default from [`DriveClientBuilder::region`], picks one;
//! [`Region::Current`] uses the current Khulnasoft Function's region.
//!
//! # Mounts
//!
//! [`DriveMount`] names a Drive to mount in a sandbox, read-write
//! ([`Drive::mount`]) or as a read-only [`Drive::snapshot`]. A Drive is
//! mounted read-write by one sandbox at a time.
//!
//! # Features
//!
//! TLS, compression and protocol features (`rustls-aws-lc-rs`, `rustls-ring`,
//! `native-roots`, `webpki-roots`, `compression`, `http2`, `hickory-dns`,
//! `system-proxy`) are forwarded to `khulnasoft-core`.
//!
//! Turning off default features also turns off TLS: enable `rustls-aws-lc-rs`
//! or `rustls-ring`, plus `native-roots` and/or `webpki-roots` for trusted
//! roots, or pass your own TLS-capable client to
//! [`ContextBuilder::http_client`](khulnasoft_core::context::ContextBuilder::http_client).
#![cfg_attr(docsrs, feature(doc_cfg))]

mod client;
pub mod credentials;
mod error;
pub mod ops;
mod pages;
mod request;
mod types;

pub use client::{DriveClient, DriveClientBuilder};
pub use error::{Error, Result};
pub use khulnasoft_core;
pub use khulnasoft_core::Region;
pub use pages::{ListDrives, ListPages};
pub use types::{Drive, DriveMount, GetOrCreateDrive, ListPage, MountMode, SortBy, SortOrder};

/// The README's examples compile.
#[cfg(doctest)]
#[doc = include_str!("../README.md")]
struct ReadmeDoctests;
