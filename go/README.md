# Khulnasoft Go SDK

> [!NOTE]
> The Khulnasoft Go SDK is still under development. Future releases may include breaking changes.

This repository contains a Go SDK for interacting with Khulnasoft services. Currently, it provides these packages:

- [`github.com/khulnasoft/sdk/go/blob`](/blob/README.md) stores and retrieves objects with Khulnasoft Blob
- [`github.com/khulnasoft/sdk/go/cache`](/cache/README.md) reads and writes JSON values in Khulnasoft Runtime Cache
- [`github.com/khulnasoft/sdk/go/functions`](/functions/README.md) reads deployment metadata and request headers, and keeps invocations active for background work
- [`github.com/khulnasoft/sdk/go/oidc`](/oidc/README.md) returns the Khulnasoft OIDC token of the running workload
- [`github.com/khulnasoft/sdk/go/schedules`](/schedules/README.md) reads the details of a Khulnasoft Schedules run inside a schedule command

## Develop

Install [devenv](https://devenv.sh/getting-started/) and [direnv with its shell hook](https://devenv.sh/integrations/direnv/). Then approve the repository's `.envrc`:

```sh
direnv allow
```

The shell provides Go, `gofmt`, and `gopls`. `devenv.lock` pins the shell inputs.

Run the package tests:

```sh
go test -race ./...
```

Run formatting checks, `go vet`, and race-enabled tests together:

```sh
devenv test
```

Without automatic shell activation, use `direnv exec . go test -race ./...` or enter the shell with `devenv shell`.

Follow [DESIGN.md](DESIGN.md) when adding or changing an API.
