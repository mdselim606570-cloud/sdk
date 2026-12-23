# khulnasoft

The aggregate distribution: it owns only the `khulnasoft` console script and otherwise installs the SDK's packages as dependencies.

Lives in [[src/khulnasoft]]. Its sources sit directly in that directory rather than a nested `khulnasoft/` package; the Hatch wheel config maps the directory onto `khulnasoft`.

Every other `khulnasoft.*` module comes from a dependency: [[khulnasoft-blob]], [[khulnasoft-cache]], [[khulnasoft-context]], [[khulnasoft-cron]], [[khulnasoft-headers]], [[khulnasoft-internal-core]], [[khulnasoft-internal-telemetry]], [[khulnasoft-oidc]], [[khulnasoft-platform]], [[khulnasoft-queue]], [[khulnasoft-sandbox]], and [[khulnasoft-workflow]]. The remaining service packages and the framework integrations are installed separately.

## Console script

Installing the package adds a `khulnasoft` command that delegates to the KhulnaSoft CLI.

[[src/khulnasoft/__main__.py#main]] executes `npx khulnasoft` with the original arguments and fails with a clear message when `npx` is unavailable. The Python package does not reimplement the CLI.
