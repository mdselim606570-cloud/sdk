# @khulnasoft/passport

Identity resolution and session lookup.

## Usage

```ts
import { PassportClient, localIdentity } from '@khulnasoft/passport';

const passport = new PassportClient({ identity: localIdentity() });
console.log(passport.whoami());
const session = await passport.session();
```
