# khulnasoft-oidc

Rust SDK for [KhulnaSoft OIDC](https://khulnasoft.com/docs/oidc): exchanges the deployment's OIDC token for one with another audience, for services that accept only their own (AWS STS, for example).

> **Experimental alpha.** This SDK is in early development and is published
> only as alpha prereleases (`0.1.0-alpha.N`). Any release, including the next
> alpha, may change the API or behaviour incompatibly, and it is not yet
> recommended for production use. Cargo can update between alpha releases, so
> pin an exact version (`=0.1.0-alpha.N`) and read the
> [release notes](https://github.com/khulnasoft/sdk/releases) before
> upgrading. Report problems in [GitHub issues](https://github.com/khulnasoft/sdk/issues).

The token exchanged is the one `khulnasoft_core::Context` finds: the request's
`x-khulnasoft-oidc-token` in a request's context, else `KHULNASOFT_OIDC_TOKEN_FILE` or
`KHULNASOFT_OIDC_TOKEN`.

```rust,no_run
use khulnasoft_oidc::OidcClient;
use khulnasoft_oidc::khulnasoft_core::Context;

async fn handle(ctx: &Context, oidc: &OidcClient, headers: &http::HeaderMap) -> khulnasoft_oidc::Result<()> {
    // Exchange this request's token for one AWS STS accepts.
    let oidc = oidc.with_context(&ctx.with_headers(headers));
    let token = oidc.exchange("https://sts.amazonaws.com").await?;
    println!("exchanged a token ({} bytes)", token.expose().len());
    Ok(())
}
```

Exchanged tokens expire when the original does, and are not cached: every
call exchanges again.
