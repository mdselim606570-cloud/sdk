import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

export interface Sandbox {
  id: string;
  status: 'pending' | 'running' | 'stopped' | 'failed';
  createdAt?: string;
}

export interface SandboxCommandResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  durationMs?: number;
}

export type SandboxClientOptions = ClientOptions;

/** Sandbox service client: ephemeral execution environments. */
export class SandboxClient {
  private readonly http: KhulnasoftClient;

  constructor(options: SandboxClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  async create(options: { runtime?: string; timeoutSeconds?: number } = {}): Promise<Sandbox> {
    return this.http.post<Sandbox>('/v1/sandboxes', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(options),
    });
  }

  async get(sandboxId: string): Promise<Sandbox> {
    return this.http.get<Sandbox>(
      `/v1/sandboxes/${encodeURIComponent(sandboxId)}`,
    );
  }

  async run(
    sandboxId: string,
    command: string,
    args: string[] = [],
  ): Promise<SandboxCommandResult> {
    return this.http.post<SandboxCommandResult>(
      `/v1/sandboxes/${encodeURIComponent(sandboxId)}/exec`,
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ command, args }),
      },
    );
  }

  async stop(sandboxId: string): Promise<void> {
    await this.http.post(
      `/v1/sandboxes/${encodeURIComponent(sandboxId)}/stop`,
    );
  }

  async destroy(sandboxId: string): Promise<void> {
    await this.http.delete(
      `/v1/sandboxes/${encodeURIComponent(sandboxId)}`,
    );
  }
}

export function getSandboxService(
  options?: SandboxClientOptions,
): SandboxClient {
  return new SandboxClient(options);
}
