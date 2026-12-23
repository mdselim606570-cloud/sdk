# khulnasoft-oidc

Resolves the KhulnaSoft OIDC token for outbound calls, combines it into credentials, and verifies inbound OIDC tokens.

Lives in [[src/khulnasoft-oidc]] and is exposed as [[src/khulnasoft-oidc/khulnasoft/oidc/__init__.py|khulnasoft.oidc]], with async twins in [[src/khulnasoft-oidc/khulnasoft/oidc/aio.py|khulnasoft.oidc.aio]]. The resolution order shared by every service is summarized in [[runtime#OIDC credentials]].

## Token resolution

Lookup prefers ambient sources and refreshes from the KhulnaSoft CLI only in a linked local project.

[[src/khulnasoft-oidc/khulnasoft/oidc/token.py#get_khulnasoft_oidc_token_from_context]] checks the request header, then `KHULNASOFT_OIDC_TOKEN`, then the file named by `KHULNASOFT_OIDC_TOKEN_FILE`. A header token is cached and reused while it is unexpired, so a later call in a different context still finds a token.

[[src/khulnasoft-oidc/khulnasoft/oidc/token.py#get_khulnasoft_oidc_token]] goes further when the ambient token is missing or expired. If a `.khulnasoft` project link exists and the per-project disk cache is stale or empty, it asks `khulnasoft project token` for a fresh token and validates its JWT payload before caching it or exporting it as `KHULNASOFT_OIDC_TOKEN`. Without a project link it fails with an actionable error.

Like the JS SDK, it falls back to the legacy `auth.json` exchange only for file-backed logins with a bearer token, and only when the CLI is missing or exits with a positive nonzero status. DPoP and keyring logins, signal termination, timeouts, other execution errors, and malformed output from a zero exit never trigger fallback.

The file source is re-read shortly before the cached token expires and backs off after a failed read, so a rotating file does not cause a read on every call.

## Credentials

Services that need project scope get a token plus project and team IDs from one function.

[[src/khulnasoft-oidc/khulnasoft/oidc/credentials.py#get_credentials]] takes explicit values first. With an OIDC token, it reads `KHULNASOFT_PROJECT_ID` and `KHULNASOFT_TEAM_ID`, falling back to the token's `project_id` and `owner_id` claims. Without one, missing arguments come from `KHULNASOFT_TOKEN`, `KHULNASOFT_PROJECT_ID`, and `KHULNASOFT_ORG_ID` (preferred over `KHULNASOFT_TEAM_ID`).

## Verification

Inbound token verification is deliberately narrow, because the known JWT failures in this space are algorithm or key confusion bugs.

[[src/khulnasoft-oidc/khulnasoft/oidc/verify.py#verify_khulnasoft_oidc_token]] accepts only RS256, pins the issuer to KhulnaSoft's OIDC service (including team-scoped issuers), and resolves keys by `kid` from a constant JWKS URL. Claims are checked only after the signature verifies. The JWKS is cached with a rate-limited refetch, so an attacker cycling unknown `kid` values cannot force a fetch per request.

Passing `issuer="passport"` pins the issuer to KhulnaSoft Passport instead, for [[khulnasoft-passport]]. The issuer is chosen from a closed set rather than given as a URL, so a caller can never widen verification beyond KhulnaSoft's issuers.

It fails closed: if the expected project or environment cannot be resolved from arguments, `KHULNASOFT_PROJECT_ID`, or `KHULNASOFT_TARGET_ENV`/`KHULNASOFT_ENV`, every token is rejected. Verification needs the `verify` extra, and `cryptography` is never imported without it.

[[src/khulnasoft-oidc/khulnasoft/oidc/verify.py#resolve_khulnasoft_oidc_token_identity]] verifies a token and reduces its identity claims to an opaque digest, so callers can key state on an identity that stays stable across token refreshes. It does not authorize; [[khulnasoft-connect]] uses it for cache keys.
