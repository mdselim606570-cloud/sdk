import type { ClientOptions } from '@khulnasoft/internal-core';
import { KhulnasoftClient } from '@khulnasoft/internal-core';

export interface Drive {
  id: string;
  name: string;
  createdAt?: string;
}

export interface DriveFile {
  path: string;
  size?: number;
  contentType?: string;
  modifiedAt?: string;
}

export interface DrivesClientOptions extends ClientOptions {
  driveId?: string;
}

/** Drives service client: drive CRUD and file operations. */
export class DrivesClient {
  private readonly http: KhulnasoftClient;
  private readonly driveId?: string;

  constructor(options: DrivesClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
    if (options.driveId !== undefined) this.driveId = options.driveId;
  }

  private base(): string {
    return this.driveId === undefined
      ? '/v1/drives'
      : `/v1/drives/${encodeURIComponent(this.driveId)}`;
  }

  async listDrives(): Promise<Drive[]> {
    const res = await this.http.get<{ drives: Drive[] }>('/v1/drives');
    return res.drives;
  }

  async createDrive(name: string): Promise<Drive> {
    return this.http.post<Drive>('/v1/drives', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name }),
    });
  }

  async listFiles(path = '/'): Promise<DriveFile[]> {
    const res = await this.http.get<{ files: DriveFile[] }>(
      `${this.base()}/files`,
      { query: { path } },
    );
    return res.files;
  }

  async readFile(path: string): Promise<Response> {
    return this.http.requestRaw(
      `${this.base()}/files/${encodeURIComponent(path)}`,
    );
  }

  async writeFile(
    path: string,
    body: RequestInit['body'],
    contentType?: string,
  ): Promise<DriveFile> {
    const headers: Record<string, string> = {};
    if (contentType !== undefined) headers['content-type'] = contentType;
    return this.http.put<DriveFile>(
      `${this.base()}/files/${encodeURIComponent(path)}`,
      { headers, body },
    );
  }

  async deleteFile(path: string): Promise<void> {
    await this.http.delete(
      `${this.base()}/files/${encodeURIComponent(path)}`,
    );
  }
}

export function getDrivesService(options?: DrivesClientOptions): DrivesClient {
  return new DrivesClient(options);
}
