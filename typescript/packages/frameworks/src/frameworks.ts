/**
 * Framework definitions: the marker files and `package.json` dependencies
 * that identify each supported framework.
 */

export type FrameworkId =
  | 'go'
  | 'h3'
  | 'hono'
  | 'nestjs'
  | 'next'
  | 'node'
  | 'python'
  | 'remix'
  | 'ruby'
  | 'rust'
  | 'redwood';

export interface FrameworkDefinition {
  /** Stable identifier. */
  readonly id: FrameworkId;
  /** Human-readable name. */
  readonly name: string;
  /**
   * Files whose presence in the project root indicates the framework
   * (e.g. `go.mod`, `Gemfile`, `pyproject.toml`).
   */
  readonly markerFiles: readonly string[];
  /**
   * `package.json` dependency names (dependencies, devDependencies or
   * peerDependencies) that indicate the framework.
   */
  readonly packages: readonly string[];
}

export const FRAMEWORKS: readonly FrameworkDefinition[] = [
  {
    id: 'redwood',
    name: 'RedwoodJS',
    markerFiles: ['redwood.toml'],
    packages: ['@redwoodjs/core', '@redwoodjs/web', '@redwoodjs/api'],
  },
  {
    id: 'remix',
    name: 'Remix',
    markerFiles: ['remix.config.js', 'remix.config.ts'],
    packages: ['@remix-run/node', '@remix-run/react', '@remix-run/dev'],
  },
  {
    id: 'nestjs',
    name: 'NestJS',
    markerFiles: ['nest-cli.json'],
    packages: ['@nestjs/core', '@nestjs/common', '@nestjs/platform-express'],
  },
  {
    id: 'next',
    name: 'Next.js',
    markerFiles: ['next.config.js', 'next.config.mjs', 'next.config.ts'],
    packages: ['next'],
  },
  {
    id: 'hono',
    name: 'Hono',
    markerFiles: [],
    packages: ['hono'],
  },
  {
    id: 'h3',
    name: 'h3',
    markerFiles: [],
    packages: ['h3'],
  },
  {
    id: 'go',
    name: 'Go',
    markerFiles: ['go.mod', 'go.work'],
    packages: [],
  },
  {
    id: 'python',
    name: 'Python',
    markerFiles: [
      'pyproject.toml',
      'requirements.txt',
      'setup.py',
      'setup.cfg',
      'Pipfile',
      'poetry.lock',
    ],
    packages: [],
  },
  {
    id: 'ruby',
    name: 'Ruby',
    markerFiles: ['Gemfile', 'Gemfile.lock', 'Rakefile'],
    packages: [],
  },
  {
    id: 'rust',
    name: 'Rust',
    markerFiles: ['Cargo.toml', 'Cargo.lock'],
    packages: [],
  },
  {
    id: 'node',
    name: 'Node.js',
    markerFiles: ['package.json'],
    packages: [],
  },
] as const;

export const FRAMEWORKS_BY_ID: Readonly<Record<FrameworkId, FrameworkDefinition>> =
  Object.fromEntries(FRAMEWORKS.map((f) => [f.id, f])) as Record<
    FrameworkId,
    FrameworkDefinition
  >;

const FRAMEWORK_IDS = new Set<string>(FRAMEWORKS.map((f) => f.id));

/** Type guard for {@link FrameworkId}. */
export function isFrameworkId(value: unknown): value is FrameworkId {
  return typeof value === 'string' && FRAMEWORK_IDS.has(value);
}
