# Runtime Cache

KhulnaSoft Runtime Cache: a regional key-value cache of JSON values with a TTL and tags, shared by a project's functions, middleware and builds.

The behavioural references are `khulnasoft-cache` (Python, with the Python runtime's `khulnasoft_runtime/cache.py`), `getCache` in `@khulnasoft/functions` and khulnasoft-go's `cache` package (khulnasoft/khulnasoft-go#3), whose stricter choices this crate follows.

khulnasoft-go is the reference for strictness (errors returned, no in-memory fallback, validated configuration, like khulnasoft-py's `strict=True`).

## Configuration

The platform names the cache, with its credentials, through the environment, read from the client's context once when it is built. The variables are the ones every other SDK reads.

| Variable | Required | Meaning |
|---|---|---|
| `RUNTIME_CACHE_ENDPOINT` | yes | Absolute `http(s)` URL of the cache service |
| `RUNTIME_CACHE_HEADERS` | yes | JSON object of string headers sent with every request; `{}` is valid |
| `RUNTIME_CACHE_TIMEOUT` | no | Request timeout in milliseconds (default 500), unless the builder sets one |
| `RUNTIME_CACHE_DISABLE_BUILD_CACHE` | no | `true` turns Runtime Cache off |

- Anything missing or invalid, or the disable switch, fails `build()` as `Error::Core` (a config error naming the variable, never its value).
- There is no in-memory fallback: the JavaScript and Python SDKs fall back to one and log unless strict, which hides a misconfiguration behind a cache that always misses across instances.
- The headers may hold credentials: they are read as a `Token`, their values are marked sensitive, and the client's `Debug` omits them and the endpoint.
- Plain `http` is allowed: `khulnasoft dev` serves the cache on a local listener, rewritten to `host.docker.internal` for containers.

### Request headers

Inside Node.js and Python functions the runtime passes each request's cache in `x-khulnasoft-sc-*` headers; this crate does not read them, because the platform does not send them to Rust functions.

The Python runtime (`khulnasoft_runtime/cache.py`) builds a per-request cache from `x-khulnasoft-sc-headers`, `-host`, `-basepath` and `-protocol`. A live probe of a deployed Rust function (December 2026) found none of them, and no `RUNTIME_CACHE_*` variables either, only `x-khulnasoft-oidc-token`. Rust functions are expected to move straight to an OIDC-based credential rather than gain them.

### Credentials

The client adds no credential of its own: whatever authenticates a request is in `RUNTIME_CACHE_HEADERS`, put there by the platform.

In builds and `khulnasoft dev` the platform sets both variables; deployed Rust functions get neither these nor the request headers ([[runtime-cache#Configuration#Request headers]]), so Runtime Cache is not available to them yet. For daemons on Hive the plan (khulnasoft-go#3) is that `RUNTIME_CACHE_HEADERS` is `{}` and Hive adds the credential to outgoing requests, so app code never sees it. Container-image Functions are not supported yet: their auth design is open, with an OIDC-based exchange preferred, which can go inside `build()` without an API change.

## Client

[[crates/khulnasoft-cache/src/client.rs#RuntimeCacheClient]] is built from a context like every other client, sharing its pool; settings are on its builder.

- `namespace` and `namespace_separator` (default `$`; an empty one keeps the default, as in the other SDKs) prefix hashed keys ([[runtime-cache#Keys]]).
- `key_hash` replaces SHA-256; entries are then shared only with clients that hash the same way.
- `timeout` replaces `RUNTIME_CACHE_TIMEOUT` and the 500 ms default. It is a total timeout per attempt, response body included, applied with reqwest's per-request timeout.
- `retry` takes a core `RetryPolicy`, default `RetryPolicy::none()` ([[runtime-cache#Client#Retries]]).
- `max_entry_size` bounds how much of a cached value `get` buffers (default 4 MiB; the service stores at most 2 MB per entry).
- The client keeps no request data, so it has no `with_context` yet.
- khulnasoft-py's default timeout is 30 s and it ignores `RUNTIME_CACHE_TIMEOUT`; this follows `@khulnasoft/functions` and khulnasoft-go (500 ms, the variable honoured), since a cache is only worth waiting for briefly.

### Retries

Nothing is retried by default, to match the other SDKs: `@khulnasoft/functions`, khulnasoft-cache and khulnasoft-go each send one request per operation. `RuntimeCacheClientBuilder::retry` opts in, through core's `RetryPolicy` like every other crate here.

- Parity is the reason for the default, so the same outage looks the same from every SDK ([[api-design#Behaviour Parity, Not Interface Parity]]). It is also a reasonable default on its own: a failed `get` usually means computing the value, which a retry would only delay. If the other SDKs start retrying, this default should follow.
- Every operation is idempotent (`set` replaces, `delete` and `expire_tags` repeat harmlessly), so opting in is safe. It matters most for `set` and `expire_tags`, whose silent failure leaves stale data.
- Transport failures classified transient by `retry::is_transient`, `429` and `5xx` are retried with the policy's backoff; other statuses are returned at once. A body that fails mid-read in `get` is not retried.
- `Retry-After` is ignored: the service sends it in milliseconds rather than seconds, and no other SDK reads it yet. Honour it once the service is fixed.
- Each attempt has the client's timeout; a deadline on the whole operation is the caller's `tokio::time::timeout`, as elsewhere ([[api-design#Connection Pools And Timeouts]]).

## Keys

A key is sent as the lowercase hex SHA-256 of its UTF-8 bytes, prefixed with `namespace` and the separator when there is a namespace: `products$2c70e1…`.

- This matches `@khulnasoft/functions` on main and khulnasoft-cache 0.9.0 (khulnasoft/khulnasoft-py#569; earlier releases used a 32-bit djb2 hash, so their entries are not shared). khulnasoft-cache replaces lone surrogates with U+FFFD before hashing, as JavaScript's `TextEncoder` does; Rust strings cannot hold them. `tests/data/wire-keys.json` holds the shared vectors, copied from khulnasoft-go.
- The transformed key is one percent-encoded path segment after the endpoint. As in the other SDKs, nothing checks it against the service's own routes (`revalidate` and the like); only a custom hash could produce one.
- Rust strings are always UTF-8, so khulnasoft-go's invalid-UTF-8 checks have no equivalent.

## Values

Values are JSON: `set` encodes any `Serialize` value with serde_json and `get` decodes into any `DeserializeOwned` type, so entries are shared with the other SDKs, which also store JSON.

There is no raw-bytes mode, as in the other SDKs: a `Vec<u8>` becomes a JSON array of numbers, so binary data should be encoded (for example as base64) first. A `get` that returns the raw JSON is an open question.

## Operations

Each operation is a request builder ending in `.send().await` or `.await`; only `200` is success, and other statuses are `Error::Status` without the body.

### Get

`get::<T>(key)` sends `GET <endpoint>/<key>` and returns `Ok(Some(T))` only for `200` with `x-khulnasoft-cache-state: fresh`.

`404`, and a `200` in any other state (`stale`, `expired`, none), are `Ok(None)` without reading the body. The state is compared case-insensitively, as khulnasoft-py does. A missing state is a miss, as in `@khulnasoft/functions` and khulnasoft-go; khulnasoft-py treats it as a hit. A cached JSON `null` is a hit. A body that does not decode as `T`, or has trailing data, is `Error::Json`.

### Set

`set(key, value)` posts the value as JSON (serde_json escapes no HTML, matching the other SDKs) with optional headers.

- `ttl(Duration)` sends `x-khulnasoft-revalidate` in whole seconds, rounded up; zero sends nothing, leaving the service default.
- `tag`/`tags` send `x-khulnasoft-cache-tags`, comma-joined. A tag with a comma, which would split, is `InvalidInput`; one that is not a valid header value (CR, LF and other control characters) is too.
- `name` sends `x-khulnasoft-cache-item-name`, the entry's label in cache observability. Without one nothing is sent, as in khulnasoft-py and khulnasoft-go; `@khulnasoft/functions` sends the original key, which would put a key the app may consider private in observability.
- A value that fails to serialize is `Error::Json`, reported by `send()`.
- The builder's `Debug` shows the key but only the encoded value's length, as khulnasoft-blob's `Body` does, since values are likelier to hold personal data.

### Delete

`delete(key)` sends `DELETE <endpoint>/<key>`.

### Expire tags

`expire_tags(tags)` posts to `<endpoint>/revalidate?tags=<comma-joined>`, form-encoded, expiring matching entries in every namespace.

With no tags, nothing is sent. Tags with commas are refused, as for `set`; nothing else is checked, as in the other SDKs. Success means the service accepted the request, not that every region has applied it.

## Open Questions

Choices left for review before this crate ships.

- Redirects: khulnasoft-go disables them so the platform headers reach only the endpoint, but reqwest's redirect policy is per pool, and the client shares the context's. It follows redirects, as `fetch` in `@khulnasoft/functions` does; reqwest drops only `Authorization` and cookie headers across hosts. A dedicated pool would fix it at the cost of the shared-pool rule.
- A raw-JSON `get` that skips decoding.
- khulnasoft-py's `contains` (a `get` that skips the body): not added, since `get::<serde::de::IgnoredAny>` does the same.
- khulnasoft-py's `invalidate_by_tag`/`dangerously_delete_by_tag` purge the CDN cache through the request's purge API, not Runtime Cache; they belong to a functions crate.
