# KhulnaSoft Platform

Python clients for the KhulnaSoft REST API, available sync and async.

```sh
pip install khulnasoft-platform
```

## Modules

- `khulnasoft.deployments` - deployment creation and deployment file upload helpers
- `khulnasoft.projects` - project list, create, update, and delete helpers
- `khulnasoft.project_routes` - project-level routing rule staging, publishing, and history
- `khulnasoft.client` - grouped `KhulnaSoft` / `AsyncKhulnaSoft` clients for the modules above

## Usage

```python
import asyncio

from khulnasoft.client import AsyncKhulnaSoft


async def main() -> None:
    khulnasoft = AsyncKhulnaSoft()  # reads KHULNASOFT_TOKEN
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
