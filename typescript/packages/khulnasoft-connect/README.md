# @khulnasoft/connect

Connect service client for MCP server registry operations.

## Usage

```ts
import { getConnectService } from '@khulnasoft/connect';

const connect = getConnectService({ token: process.env.KHULNASOFT_TOKEN });
const servers = await connect.listServers();
await connect.registerServer({ name: 'docs', url: 'https://mcp.example.com' });
```
