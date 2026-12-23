# @typescript/build-utils

Build-time utilities for TypeScript builders, inspired by Vercel's
[`@vercel/build-utils`](https://github.com/vercel/vercel/tree/main/packages/build-utils).

## Features

- **File abstractions** — `FileFsRef` (file on disk), `FileBlob` (in-memory
  contents), `FileRef` (digest-addressed reference), all implementing
  `FileBase` with `toStream()`/`toBuffer()`/`digest()` where applicable.
- **Build Output types** — `Lambda`, `EdgeFunction`, `StaticOutput`,
  `BuildOutput`, `BuildResult`, `Files`, plus `isLambdaOutput`/
  `isEdgeFunctionOutput` type guards.
- **Cache paths** — `defaultCachePathGlob` and `isCacheablePath()`
  (minimatch-based) for persisting dependency caches between builds.
- **Env helpers** — `cloneEnv`, `getEnv`, `getEnvAsUrl`,
  `getEnvAsUrlOrThrow`.
- **Debug logging** — `createDebug(namespace)` with `DEBUG` env matching.
- **Fs utilities** — `isDirectory`, `isFile`, `isSymbolicLink`, `readLink`,
  `streamToBuffer`, `iterateStream`.

## Usage

```ts
import { FileFsRef, FileBlob, isCacheablePath } from '@typescript/build-utils';

const file = await FileFsRef.fromFsPath({ fsPath: './dist/index.js' });
const buf = await file.toBuffer();
const digest = await file.digest(); // sha1 hex

const blob = FileBlob.fromStream({ stream: process.stdin });

isCacheablePath('node_modules/foo'); // true
```
