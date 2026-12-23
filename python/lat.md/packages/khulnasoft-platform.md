# khulnasoft-platform

Clients for the KhulnaSoft REST API: deployments, projects, and project routing rules, available sync and async.

Lives in [[src/khulnasoft-platform]] and is exposed as [[src/khulnasoft-platform/khulnasoft/deployments/__init__.py|khulnasoft.deployments]], [[src/khulnasoft-platform/khulnasoft/projects/__init__.py|khulnasoft.projects]], [[src/khulnasoft-platform/khulnasoft/project_routes/__init__.py|khulnasoft.project_routes]], and [[src/khulnasoft-platform/khulnasoft/client.py|khulnasoft.client]]. It depends on [[khulnasoft-internal-core]] and on [[khulnasoft-internal-telemetry]] for usage tracking.

## REST API clients

Deployments, projects, and project routing rules are thin clients over the KhulnaSoft REST API, available sync and async.

[[src/khulnasoft-platform/khulnasoft/client.py#KhulnaSoft]] and [[src/khulnasoft-platform/khulnasoft/client.py#AsyncKhulnaSoft]] group the per-resource clients behind one access token. The module-level helpers ([[src/khulnasoft-platform/khulnasoft/deployments/__init__.py|khulnasoft.deployments]], [[src/khulnasoft-platform/khulnasoft/projects/__init__.py|khulnasoft.projects]], [[src/khulnasoft-platform/khulnasoft/project_routes/__init__.py|khulnasoft.project_routes]]) take the token per call.

Project routes is the reference implementation of [[runtime#Sync and async parity]]. [[src/khulnasoft-platform/khulnasoft/project_routes/_internal/core.py#BaseProjectRoutesOpsClient]] holds the async business logic, and the sync and async ops clients only choose the transport. Routing changes follow the platform's staging model: rules are staged as a version, then promoted, restored, or discarded.
