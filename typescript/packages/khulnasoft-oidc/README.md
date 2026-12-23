# @khulnasoft/oidc

OIDC token credentials: decode claims, resolve tokens, expiry checks.

## Usage

```ts
import { getCredentials, decodeOidcPayload, OidcClient } from '@khulnasoft/oidc';

const creds = getCredentials(); // KHULNASOFT_OIDC_TOKEN env or { token }
const client = new OidcClient({ token: creds.token });
if (!client.isExpired()) console.log(client.claims());
```
