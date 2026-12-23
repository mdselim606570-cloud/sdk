//! Drive credentials: what a request authenticates with, and where they come
//! from.
//!
//! Every Drive belongs to one project, so a request needs a token and the
//! team and project it is for. A client asks its
//! [`DriveCredentialsProvider`] for [`DriveCredentials`] once per operation,
//! passing its context (a request's context, for a client from
//! [`DriveClient::with_context`](crate::DriveClient::with_context)). Without
//! one, clients use [`DefaultCredentials`]:
//!
//! 1. the context's Khulnasoft OIDC token
//!    ([`Context::oidc_token`](khulnasoft_core::Context::oidc_token)), for
//!    `KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID` when both are set, else for
//!    the token's own `project_id` and `owner_id` claims;
//! 2. else `KHULNASOFT_TOKEN`, `KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID`.
//!
//! These are the project credentials every project-scoped Khulnasoft SDK
//! shares, [`khulnasoft_core::credentials`], under Drives' names: a provider
//! returns [`khulnasoft_core::Result`], and its errors reach callers as
//! [`Error::Core`](crate::Error::Core).
//!
//! ```no_run
//! # async fn run(ctx: khulnasoft_drives::khulnasoft_core::Context) -> khulnasoft_drives::Result<()> {
//! use khulnasoft_drives::DriveClient;
//! use khulnasoft_drives::credentials::{self, DriveCredentials};
//!
//! // Fixed credentials.
//! let fixed = DriveClient::builder(&ctx)
//!     .credentials(DriveCredentials::new("a Khulnasoft token", "team_123", "prj_123"))
//!     .build()?;
//!
//! // Credentials fetched for every operation, e.g. from a secret store.
//! let fetched = DriveClient::builder(&ctx)
//!     .credentials(credentials::from_fn(|_ctx| async {
//!         let token = String::from("a Khulnasoft token"); // fetch it here
//!         Ok(DriveCredentials::new(token, "team_123", "prj_123"))
//!     }))
//!     .build()?;
//! # drop((fixed, fetched)); Ok(()) }
//! ```

pub use khulnasoft_core::credentials::{
    DefaultCredentials, FnCredentials, PROJECT_ID_ENV_VAR, TEAM_ID_ENV_VAR, TOKEN_ENV_VAR, from_fn,
};

/// What one operation authenticates with: a bearer token, and the team and
/// project its Drives belong to.
pub type DriveCredentials = khulnasoft_core::credentials::ProjectCredentials;

#[doc(inline)]
pub use khulnasoft_core::credentials::ProjectCredentialsProvider as DriveCredentialsProvider;
