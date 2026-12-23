import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

export interface McpServer {
  id: string;
  name: string;
  url?: string;
  tools?: string[];
}

export interface ConnectClientOptions extends ClientOptions {}

/** Connect service client: MCP server registry operations. */
export class ConnectClient {
  private readonly http: KhulnasoftClient;

  constructor(options: ConnectClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  async listServers(): Promise<McpServer[]> {
    const res = await this.http.get<{ servers: McpServer[] }>(
      '/v1/connect/servers',
    );
    return res.servers;
  }

  async getServer(id: string): Promise<McpServer> {
    return this.http.get<McpServer>(
      `/v1/connect/servers/${encodeURIComponent(id)}`,
    );
  }

  async registerServer(input: {
    name: string;
    url?: string;
    tools?: string[];
  }): Promise<McpServer> {
    return this.http.post<McpServer>('/v1/connect/servers', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    });
  }

  async removeServer(id: string): Promise<void> {
    await this.http.delete(
      `/v1/connect/servers/${encodeURIComponent(id)}`,
    );
  }
}

export function getConnectService(
  options?: ConnectClientOptions,
): ConnectClient {
  return new ConnectClient(options);
}
