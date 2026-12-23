# OIDC

Exchanging the deployment's OIDC token for one with another audience, in khulnasoft-core behind feature `oidc-exchange`; finding the token is [[architecture#Crates#khulnasoft-core#Context#OIDC Token Chain]].

`@khulnasoft/oidc` (TypeScript) is the behavioural reference; khulnasoft-py has no token exchange.

It lives in core, not only in khulnasoft-oidc, because some Khulnasoft services accept only a token exchanged for their own audience, and their service crates must be able to exchange one without depending on another service crate. khulnasoft-oidc re-exports it for applications ([[architecture#Crates#khulnasoft-oidc]]).

In core all of it is `#[doc(hidden)]` (the `oidc` module, `Context::exchange_oidc_token`, `ContextBuilder::oidc_url`) and the feature is left out of core's docs, like `transfer`: it is plumbing for the service crates, not a stable API, and applications use khulnasoft-oidc's documented re-export.

## Context Exchange

The exchange is a [[crates/khulnasoft-core/src/context/mod.rs#Context]] method, so service crates exchange the context they were built from without holding a second client.

- `ctx.exchange_oidc_token(aud)` returns the [[oidc#Token Exchange]] request for the context's token; a request's context exchanges that request's token.
- `ContextBuilder::oidc_url(url)` sets the issuer (default `https://oidc.khulnasoft.com`), so a service crate's tests point every exchange at a fake one; a URL that is not a base fails `build()` as `Config`.
- The pool is taken from the context when the request is sent, as `oidc_token()` reads the token file then.

## OIDC Client

[[crates/khulnasoft-core/src/oidc/client.rs#OidcClient]] is the public, application-facing shape of [[oidc#Context Exchange]], kept for consistency with `BlobClient` and the other SDK clients: a context and an optional issuer override.

- `OidcClient::new(&ctx)` uses the context's issuer; `OidcClient::builder(&ctx).oidc_url(url).build()` another (a URL that is not a base fails as `Config`).
- Like `BlobClient`, it takes the context's pool when built, so building fails if the pool cannot be built.
- `oidc.with_context(&request_ctx)` is the client's copy for one request, so that request's `x-khulnasoft-oidc-token` is the one exchanged.
- Errors are khulnasoft-core's `Error` for now; the crate gets its own when it grows operations with failures of their own (token verification).

## Token Exchange

`ctx.exchange_oidc_token(aud)` (or `oidc.exchange(aud)`) exchanges the context's token, or one given with `.token(t)`, for one with that audience, for services that accept only their own (AWS STS, for example).

- It sends `POST <issuer>/~token` with `{token, aud, jti?}` and reads `{token}`, as `@khulnasoft/oidc`'s `exchangeKhulnasoftOidcToken` does. The issuer authenticates the request by the token itself.
- The issuer accepts only an original Khulnasoft OIDC token (audience `https://khulnasoft.com/<owner>`, never exchanged before) and keeps its `exp`, so the exchanged token never outlives the original.
- There is no expiration buffer, as in `@khulnasoft/oidc`'s `exchangeKhulnasoftOidcToken`: the exchanged token expires with the original, so a caller that needs one lasting a while checks the original's expiry itself.
- Transport errors, `429` and `5xx` are retried with the default `RetryPolicy`, looking the context's token up again on each attempt so a rotated one is picked up; failures that outlast the retries are `CredentialsUnavailable`, others are `Api` errors with the issuer's status and message. A success response without a non-empty `token`, or over 64 KiB, is a `Decode` error; error bodies over 64 KiB are truncated, keeping their status.
- Exchanged tokens are not cached: each call exchanges again. `@khulnasoft/oidc` keeps an in-process LRU keyed by token, audience and `jti`; one can be added when a consumer exchanges often enough to need it.
