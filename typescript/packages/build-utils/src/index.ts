/**
 * `@typescript/build-utils` — build-time utilities for TypeScript builders,
 * inspired by Vercel's `@vercel/build-utils`.
 *
 * Provides file abstractions (`FileFsRef`, `FileBlob`, `FileRef`), Build
 * Output types, cache-path matching, env helpers, a debug logger and
 * filesystem utilities.
 */

export {
  FileBlob,
  FileFsRef,
  FileRef,
  type FileBase,
  type FileBlobFromStreamOptions,
  type FileBlobOptions,
  type FileFsRefOptions,
  type FileOutput,
  type FileRefOptions,
} from './file.js';
export {
  isEdgeFunctionOutput,
  isLambdaOutput,
  type Architecture,
  type BuildOutput,
  type BuildResult,
  type EdgeFunction,
  type Files,
  type Lambda,
  type StaticOutput,
} from './types.js';
export {
  defaultCachePathGlob,
  isCacheablePath,
} from './cache.js';
export {
  cloneEnv,
  getEnv,
  getEnvAsUrl,
  getEnvAsUrlOrThrow,
} from './env.js';
export { createDebug } from './debug.js';
export {
  isDirectory,
  isFile,
  isSymbolicLink,
  iterateStream,
  readLink,
  streamToBuffer,
} from './fs-utils.js';
