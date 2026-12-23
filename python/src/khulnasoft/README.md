# khulnasoft

`khulnasoft` is the aggregate distribution of the KhulnaSoft Python SDK. Installing it
installs the SDK's packages and the `khulnasoft` console script, which runs the
KhulnaSoft CLI through `npx khulnasoft`.

```sh
pip install khulnasoft
```

## Public Modules

| Module | Distribution |
| --- | --- |
| `khulnasoft.api` - shared API session context | `khulnasoft-internal-core` |
| `khulnasoft.blob` - Blob object storage | `khulnasoft-blob` |
| `khulnasoft.cache` - Runtime Cache clients and invalidation helpers | `khulnasoft-cache` |
| `khulnasoft.client` - `AsyncKhulnaSoft` and `KhulnaSoft` grouped clients | `khulnasoft-platform` |
| `khulnasoft.cron` - cron decorators and schedule helpers | `khulnasoft-cron` |
| `khulnasoft.deployments` - deployment creation and file upload helpers | `khulnasoft-platform` |
| `khulnasoft.env` - KhulnaSoft system environment variable parsing | `khulnasoft-context` |
| `khulnasoft.errors` - shared exceptions | `khulnasoft-internal-core` |
| `khulnasoft.functions` - convenience exports for function code | `khulnasoft-context` |
| `khulnasoft.headers` - request header context, IP, and geolocation helpers | `khulnasoft-headers` |
| `khulnasoft.oidc` - OIDC token lookup, refresh, credentials, and payload decoding | `khulnasoft-oidc` |
| `khulnasoft.project_routes` - project-level routing rule staging, publishing, and history | `khulnasoft-platform` |
| `khulnasoft.projects` - project list, create, update, and delete helpers | `khulnasoft-platform` |
| `khulnasoft.queue` - Queue topics, publishing, and subscribers | `khulnasoft-queue` |
| `khulnasoft.sandbox` - Sandbox creation, commands, files, and snapshots | `khulnasoft-sandbox` |
| `khulnasoft.workflow` - Workflows, steps, sleeps, hooks, and run startup | `khulnasoft-workflow` |

## Internals

`khulnasoft._internal` contains implementation details shared by the public modules.
Do not import from it in application code or generated examples; it may change
without public API guarantees.
