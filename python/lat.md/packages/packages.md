One document per workspace distribution, covering what it owns, how it works, and the design decisions behind it.

Package READMEs remain the user-facing reference. These pages explain the behavior and constraints a contributor needs before changing a package. See [[architecture]] for how the distributions fit together.

## Aggregate

The distribution most applications install.

- [[khulnasoft]] — the `khulnasoft` console script plus dependencies on the foundation and most service packages.

## Foundation

Shared building blocks that service packages depend on; most applications never import them directly.

- [[khulnasoft-internal-core]] — sessions, transports, sync/async bridging, and shared errors.
- [[khulnasoft-headers]] — the per-request header store and geolocation helpers.
- [[khulnasoft-oidc]] — OIDC token resolution, credentials, and inbound token verification.
- [[khulnasoft-internal-telemetry]] — opt-out SDK usage telemetry.

## Services

Each wraps one Khulnasoft product.

- [[khulnasoft-cron]] — cron job declarations discovered by the Khulnasoft build.
- [[khulnasoft-platform]] — deployments, projects, and project routes over the Khulnasoft REST API, plus the grouped clients.
- [[khulnasoft-context]] — function runtime helpers and Khulnasoft system environment parsing.
- [[khulnasoft-blob]] — Khulnasoft Blob uploads, downloads, collections, and multipart uploads.
- [[khulnasoft-cache]] — Runtime Cache clients and tag invalidation.
- [[khulnasoft-queue]] — Khulnasoft Queues publishing, push delivery, polling, and local emulation.
- [[khulnasoft-sandbox]] — Khulnasoft Sandbox lifecycle, processes, filesystems, drive mounts, and PTYs.
- [[khulnasoft-drives]] — Khulnasoft Drives: persistent filesystems that sandboxes mount.
- [[khulnasoft-schedules]] — Khulnasoft Schedules declared in code or managed through the API, and the firings they run.
- [[khulnasoft-workflow]] — durable workflows replayed from an event log.
- [[khulnasoft-connect]] — short-lived third-party credentials brokered by Khulnasoft Connect.
- [[khulnasoft-passport]] — Khulnasoft Passport visitor identities, read from the request and verified.
- [[khulnasoft-proxy]] — Python routing middleware that runs in front of the app.

## Framework integrations

Adapters that run existing task frameworks on Khulnasoft Queues, keeping results or state in Runtime Cache.

- [[khulnasoft-celery]] — Celery broker transport and result backend.
- [[khulnasoft-dramatiq]] — Dramatiq broker and result backend.
- [[khulnasoft-django-tasks]] — Django tasks backend.
- [[khulnasoft-apscheduler]] — APScheduler 3.x schedules driven by delayed queue messages.
