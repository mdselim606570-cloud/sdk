import { KhulnasoftClient, type ClientOptions } from '@khulnasoft/internal-core';

export interface Project {
  id: string;
  name: string;
  accountId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateProjectInput {
  name: string;
  accountId?: string;
}

export interface UpdateProjectInput {
  name?: string;
}

export interface ProjectsClientOptions extends ClientOptions {}

/** Platform API client for project management. */
export class ProjectsClient {
  private readonly http: KhulnasoftClient;

  constructor(options: ProjectsClientOptions = {}) {
    this.http = new KhulnasoftClient(options);
  }

  async list(): Promise<Project[]> {
    const res = await this.http.get<{ projects: Project[] }>('/v1/projects');
    return res.projects;
  }

  async get(projectId: string): Promise<Project> {
    return this.http.get<Project>(`/v1/projects/${encodeURIComponent(projectId)}`);
  }

  async create(input: CreateProjectInput): Promise<Project> {
    const body: Record<string, unknown> = { name: input.name };
    if (input.accountId !== undefined) body.accountId = input.accountId;
    return this.http.post<Project>('/v1/projects', {
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  async update(projectId: string, input: UpdateProjectInput): Promise<Project> {
    return this.http.patch<Project>(
      `/v1/projects/${encodeURIComponent(projectId)}`,
      {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
  }

  async delete(projectId: string): Promise<void> {
    await this.http.delete(
      `/v1/projects/${encodeURIComponent(projectId)}`,
    );
  }
}

/** Convenience factory. */
export function createProjectsClient(
  options?: ProjectsClientOptions,
): ProjectsClient {
  return new ProjectsClient(options);
}

export const getProjects = (options?: ProjectsClientOptions) =>
  createProjectsClient(options).list();
export const createProject = (
  input: CreateProjectInput,
  options?: ProjectsClientOptions,
) => createProjectsClient(options).create(input);
export const updateProject = (
  projectId: string,
  input: UpdateProjectInput,
  options?: ProjectsClientOptions,
) => createProjectsClient(options).update(projectId, input);
export const deleteProject = (
  projectId: string,
  options?: ProjectsClientOptions,
) => createProjectsClient(options).delete(projectId);
