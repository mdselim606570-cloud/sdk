# Khulnasoft OIDC for Go

`github.com/khulnasoft/sdk/go/oidc` returns the [Khulnasoft OIDC token](https://khulnasoft.com/docs/oidc) of the running workload.  
Send it to AWS, Google Cloud, Azure, or your own API to authenticate without storing a long-lived secret.  
It's the Go counterpart of `getKhulnasoftOidcToken` in the JavaScript [`@khulnasoft/oidc`](https://khulnasoft.com/docs/oidc/reference) package.

See the [reference on pkg.go.dev](https://pkg.go.dev/github.com/khulnasoft/sdk/go/oidc) for the full API documentation.

## Install

```sh
go get github.com/khulnasoft/sdk/go/oidc
```

The package requires Go 1.25 or newer.

```go
import "github.com/khulnasoft/sdk/go/oidc"
```

## Get the token

```go
token, err := oidc.GetToken(ctx, nil)
if err != nil {
	return err
}

req.Header.Set("Authorization", "Bearer "+token)
```

`GetToken` reads the token from the environment:

1. The file that `KHULNASOFT_OIDC_TOKEN_FILE` points to, when that variable is set
2. `KHULNASOFT_OIDC_TOKEN` otherwise

Khulnasoft sets the right one for you when your code runs on Khulnasoft.

A token is short-lived, so call `GetToken` each time you need one, and don't keep the result in a variable or a client.

## In local development

- **With `khulnasoft dev`**, the Khulnasoft CLI sets `KHULNASOFT_OIDC_TOKEN` for you.
- **With your own command**, such as `go run .`, run `khulnasoft env pull` to write `KHULNASOFT_OIDC_TOKEN` to `.env.local`, then load that file into your environment. The development token expires after 12 hours, so pull again when it does.

## In a Khulnasoft Function

A Khulnasoft Function also receives its token in the `x-khulnasoft-oidc-token` header of each request. You can read the header first, and call `GetToken` when there is none:

```go
token := r.Header.Get("X-Khulnasoft-Oidc-Token")
if token == "" {
	var err error
	token, err = oidc.GetToken(r.Context(), nil)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
}
```

## Errors

- `oidc.ErrNoToken`: neither variable is set. On Khulnasoft, check that [OIDC federation](https://khulnasoft.com/docs/oidc) is enabled for the project. Locally, see [In local development](#in-local-development).
- An error wrapping `fs.ErrNotExist`: `KHULNASOFT_OIDC_TOKEN_FILE` is set, but the file doesn't exist. `GetToken` doesn't fall back to `KHULNASOFT_OIDC_TOKEN` in that case.
- An error that the token expired. Locally, run `khulnasoft env pull` again.
