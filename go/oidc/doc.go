// Package oidc returns the Khulnasoft OIDC token of the running workload, matching getKhulnasoftOidcToken in the JavaScript @khulnasoft/oidc package
//
// GetToken reads the file KHULNASOFT_OIDC_TOKEN_FILE points at when it is set, and KHULNASOFT_OIDC_TOKEN otherwise. The platform replaces the token as it nears its expiry, so call GetToken whenever a token is needed instead of keeping its result
package oidc
