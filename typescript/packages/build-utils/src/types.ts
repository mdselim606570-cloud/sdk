import type { FileOutput } from './file.js';

/** Map of output paths to file-like outputs. */
export type Files = Record<string, FileOutput>;

export type Architecture = 'x86_64' | 'arm64';

/** A serverless function output (Build Output API `lambda`). */
export interface Lambda {
  runtime: string;
  handler?: string;
  files?: Files;
  /** Memory in MB. */
  memory?: number;
  /** Max duration in seconds. */
  maxDuration?: number;
  environment?: Record<string, string>;
  architecture?: Architecture;
  /** Regions the function should run in. */
  regions?: string[];
}

/** An edge function output (Build Output API `edge-function`). */
export interface EdgeFunction {
  files: Files;
  entrypoint?: string;
  env?: Record<string, string>;
  /** Path matcher, e.g. `/api/(.*)`. */
  matcher?: string;
  /** Max duration in seconds. */
  maxDuration?: number;
  regions?: string[];
}

/** A static asset directory output (Build Output API `static`). */
export interface StaticOutput {
  files: Files;
}

/** A build output entry as produced by a builder. */
export type BuildOutput =
  | { type: 'lambda'; value: Lambda }
  | { type: 'edge-function'; value: EdgeFunction }
  | { type: 'static'; value: StaticOutput };

/** The result of a build: a list of outputs plus optional config. */
export interface BuildResult {
  output: BuildOutput[];
  /** Optional routes/redirects/rewrites for the deployment. */
  routes?: unknown[];
  /** Optional build-level environment overrides. */
  env?: Record<string, string>;
}

export function isLambdaOutput(
  output: BuildOutput,
): output is Extract<BuildOutput, { type: 'lambda' }> {
  return output.type === 'lambda';
}

export function isEdgeFunctionOutput(
  output: BuildOutput,
): output is Extract<BuildOutput, { type: 'edge-function' }> {
  return output.type === 'edge-function';
}
