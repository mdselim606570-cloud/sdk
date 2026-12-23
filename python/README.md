# KhulnaSoft Python SDK

Python SDK for KhulnaSoft APIs and KhulnaSoft Functions.

For product-level behavior, limits, and platform setup, use the official
[KhulnaSoft docs](https://khulnasoft.com/docs).

## Getting Started

Install the package:

```bash
pip install khulnasoft
```

Or with uv:

```bash
uv add khulnasoft
```

Configure the credentials via environment variables based on your app's needs:

- `BLOB_READ_WRITE_TOKEN` for KhulnaSoft Blob
- `KHULNASOFT_TOKEN` for KhulnaSoft API clients such as deployments and projects
- `KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID` for helpers that resolve
  project-scoped credentials, such as Sandbox
- `KHULNASOFT_OIDC_TOKEN` for local OIDC testing. On KhulnaSoft, OIDC helpers can read
  the request token after you register request headers with
  `khulnasoft.headers.set_headers()`.

For local OIDC development, you can load a short-lived token dynamically with
the KhulnaSoft CLI:

```bash
KHULNASOFT_OIDC_TOKEN=$(vc project token some-project) some-command
```

## Usage

```python
import asyncio

from khulnasoft.client import AsyncKhulnaSoft
from khulnasoft.oidc.credentials import get_credentials


async def main() -> None:
    credentials = get_credentials()
    khulnasoft = AsyncKhulnaSoft(access_token=credentials.token)
    deployment = await khulnasoft.deployments.create_deployment(
        body={
            "name": "hello-python",
            "project": "hello-python",
            "target": "preview",
            "files": [
                {
                    "file": "index.html",
                    "data": "<h1>Hello from Python</h1>",
                }
            ],
        }
    )

    print(f"Deployment created: https://{deployment['url']}")


asyncio.run(main())
```

## Public API Vs Internals

Import from public modules under `khulnasoft.*`, such as `khulnasoft.blob`,
`khulnasoft.cache`, `khulnasoft.headers`, `khulnasoft.oidc`, `khulnasoft.projects`, and
`khulnasoft.sandbox`. Modules under `khulnasoft._internal.*` are implementation details
and may change without public API guarantees.

Sync counterparts are available for the main client classes and module-level
helpers when you are not running an async application.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for information on development setup and
process.
