# @khulnasoft/platform

Platform API client for project management.

## Usage

```ts
import { ProjectsClient, getProjects } from '@khulnasoft/platform';

const projects = new ProjectsClient({ token: process.env.KHULNASOFT_TOKEN });
await projects.create({ name: 'my-app' });
const all = await getProjects();
```
