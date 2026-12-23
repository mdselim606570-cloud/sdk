// Package functions provides Khulnasoft deployment metadata, request-header
// helpers, and background work, matching getEnv, geolocation, ipAddress, and
// waitUntil in the JavaScript @khulnasoft/functions package.
//
// Headers are explicit inputs, not ambient request state. WithHeaders carries a
// snapshot through a standard context.Context for downstream code.
//
// IPAddress and Geolocation read headers supplied by Khulnasoft's proxy. They do not
// authenticate these values. Only trust them when your ingress prevents clients
// from supplying or overriding the proxy's headers.
//
// Wrap your server's handler with Handler, then call WaitUntil to keep a Khulnasoft
// Function's invocation active while work continues after the response is sent.
// Deadline reports when Khulnasoft will stop the invocation.
package functions
