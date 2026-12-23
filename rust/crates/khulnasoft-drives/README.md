# khulnasoft-drives

Rust SDK for KhulnaSoft Drives: named persistent filesystems that belong to one project and one region, and mount into KhulnaSoft Sandboxes.

> **Experimental alpha.** This SDK is in early development and is published
> only as alpha prereleases (`0.1.0-alpha.N`). Any release, including the next
> alpha, may change the API or behaviour incompatibly, and it is not yet
> recommended for production use. Cargo can update between alpha releases, so
> pin an exact version (`=0.1.0-alpha.N`) and read the
> [release notes](https://github.com/khulnasoft/sdk/releases) before
> upgrading. Report problems in [GitHub issues](https://github.com/khulnasoft/sdk/issues).

## Manage Drives

```rust,no_run
use khulnasoft_drives::khulnasoft_core::Context;
use khulnasoft_drives::DriveClient;

async fn run() -> khulnasoft_drives::Result<()> {
    let ctx = Context::from_env()?;
    let drives = DriveClient::new(&ctx)?;

    let cache = drives.get_or_create("cache").region("sfo1").await?;
    println!("{} in {} (created: {})", cache.drive.id, cache.drive.region, cache.created);

    // By project-local name or Drive id. A missing Drive is a 404.
    let cache = drives.get("cache").await?;

    let mut pages = drives.list().name_prefix("cache").pages();
    while let Some(page) = pages.next_page().await {
        for drive in page?.drives {
            println!("{} ({} bytes max)", drive.name, drive.max_size_bytes);
        }
    }

    // A fork copies committed data into an independent Drive, inheriting its
    // region and maximum size.
    let fork = drives.fork(&cache.name, "cache-fork").await?;
    println!("forked from {:?}", fork.parent_drive_id);

    // A Drive must be unmounted before it can be deleted.
    drives.delete(&fork.name).await?;
    Ok(())
}
```

Without a region, the API places a new Drive; `Region::Current` uses the
current KhulnaSoft Function's region (`KHULNASOFT_REGION`).

## Credentials

Requests use the context's KhulnaSoft OIDC token, for the project and team it
names (or `KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID`), else `KHULNASOFT_TOKEN`,
`KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID`. Locally, `khulnasoft env pull` provides
an OIDC token for a linked project. Drives always belong to the project the
credentials are for. To supply them yourself:

```rust,no_run
use khulnasoft_drives::credentials::DriveCredentials;
use khulnasoft_drives::khulnasoft_core::Context;
use khulnasoft_drives::DriveClient;

fn client(ctx: &Context) -> khulnasoft_drives::Result<DriveClient> {
    DriveClient::builder(ctx)
        .credentials(DriveCredentials::new("a KhulnaSoft token", "team_...", "prj_..."))
        .build()
}
```
