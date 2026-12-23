# @typescript/native

Native binding loader: platform detection and optional-deps resolution with
JS fallback. No native code is shipped.

## Usage

```ts
import { detectPlatform, loadNative } from '@typescript/native';

const info = detectPlatform(); // { platform, arch, platformArch }

const impl = loadNative(
  { packageName: '@khulnasoft/native-foo', exportName: 'run' },
  { fallback: () => jsFallback },
);
```
