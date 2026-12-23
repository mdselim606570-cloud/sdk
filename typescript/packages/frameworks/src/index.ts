/**
 * `@typescript/frameworks` — detect which framework a project uses.
 *
 * Supports Go, h3, Hono, NestJS, Next.js, Node.js, Python, Remix, Ruby,
 * Rust and RedwoodJS.
 */

export {
  FRAMEWORKS,
  FRAMEWORKS_BY_ID,
  isFrameworkId,
  type FrameworkDefinition,
  type FrameworkId,
} from './frameworks.js';
export {
  detectFramework,
  detectFrameworks,
  type DetectOptions,
} from './detect.js';
