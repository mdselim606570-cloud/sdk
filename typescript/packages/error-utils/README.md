# @typescript/error-utils

Typed error classes for SDK tooling.

## Usage

```ts
import { SdkError, ValidationError, isError, errorCode } from '@typescript/error-utils';

throw new ValidationError('name is required', { code: 'missing_name' });
if (isError(err)) console.log(errorCode(err), errorMessage(err));
```
