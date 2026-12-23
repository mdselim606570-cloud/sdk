# @khulnasoft/workflow

Workflow service client for run lifecycle management.

## Usage

```ts
import { getWorkflowService } from '@khulnasoft/workflow';

const workflows = getWorkflowService({ token: process.env.KHULNASOFT_TOKEN });
const run = await workflows.start({ workflowId: 'wf_123', input: { user: 'u1' } });
const done = await workflows.getRun(run.id);
```
