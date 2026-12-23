# Architecture

The Python SDK for Khulnasoft is a uv workspace of small distributions that together populate one `khulnasoft` import namespace.

Each distribution can be installed, versioned, and released on its own, while users still write `from khulnasoft import ...`. Workspace members are declared in [[pyproject.toml]] as everything under `src/` and `integrations/`.

## Namespace distributions

Every workspace package ships a slice of the shared `khulnasoft` namespace package rather than a top-level package of its own.

For example, [[khulnasoft-oidc]] provides `khulnasoft.oidc`, [[khulnasoft-sandbox]] provides `khulnasoft.sandbox`, and the framework integrations under [[integrations]] provide `khulnasoft.integrations.<framework>`. Each distribution has its own page under [[packages]]. Because no distribution owns `khulnasoft/__init__.py`, any combination of them can be installed side by side.

## The aggregate khulnasoft distribution

The [[khulnasoft]] distribution in [[src/khulnasoft]] is the batteries-included entry point: installing it installs most of the SDK.

It owns only the `khulnasoft` console script. Every other module it provides arrives through its dependencies on the foundation packages and the Blob, Cache, Context, Cron, Platform, Queue, Sandbox, and Workflow service packages. The other service packages and the framework integrations are installed separately.

Its sources sit directly in `src/khulnasoft/` instead of a nested `khulnasoft/` directory; the Hatch wheel config maps that directory onto the `khulnasoft` package.

## Public API and internals

Application code imports from public modules under `khulnasoft.*`; anything under a `_internal` package is an implementation detail without compatibility guarantees.

Service packages keep their private code in `khulnasoft.<service>._internal`. Cross-package internals live in [[khulnasoft-internal-core]], which is installed only as a dependency of service packages and is pinned to one minor series. It also contributes the small public `khulnasoft.api` (session context) and `khulnasoft.errors` (shared exceptions) modules.

Public value types are frozen Pydantic models, not dataclasses, as in [[khulnasoft-connect]], [[khulnasoft-passport]], [[khulnasoft-schedules]], and [[khulnasoft-drives]]. The [[khulnasoft-blob]] results predate this rule and are still frozen dataclasses. A package that adds Pydantic must also keep it out of its bundle; see [[tooling#Releases#Publishing]].

## Shared dependencies

Packages share a deliberately small runtime stack so they behave consistently when installed together.

- **HTTPX2** (`httpx2`) is the only HTTP client family the SDK installs. Legacy `httpx` clients are accepted only as a runtime migration path, through [[runtime#SDK sessions]] or the [[khulnasoft-queue]] client factory.
- **AnyIO** provides concurrency primitives in implementation code; direct `asyncio` usage is limited to tests, examples, and documentation. CI covers AnyIO as part of the [[tooling#Workspace tasks#Dependency compatibility matrix]].
- **Python 3.11** is the minimum version for every package.

Workspace dependencies are declared with lower bounds that the release tooling keeps current; see [[tooling#Releases#Dynamic dependencies]].
