//! Exchanging the Khulnasoft OIDC token for one with another audience, for
//! services that accept only their own. Service crates call
//! `Context::exchange_oidc_token`; khulnasoft-oidc re-exports [`OidcClient`] for
//! applications. Hidden: not a stable API.

mod client;
mod exchange;

pub use client::{OidcClient, OidcClientBuilder};
pub use exchange::ExchangeRequest;

use std::sync::Arc;

use crate::{Error, Result};

/// Khulnasoft's OIDC issuer.
pub const DEFAULT_OIDC_URL: &str = "https://oidc.khulnasoft.com";

/// `<url>/~token`, or `Config` if `url` is not a base URL.
pub(crate) fn token_url(url: &str) -> Result<Arc<str>> {
    let invalid = || Error::config(format!("invalid Khulnasoft OIDC URL: {url}"));
    let mut token_url = reqwest::Url::parse(url).map_err(|_| invalid())?;
    token_url
        .path_segments_mut()
        .map_err(|_| invalid())?
        .pop_if_empty()
        .push("~token");
    Ok(token_url.as_str().into())
}
