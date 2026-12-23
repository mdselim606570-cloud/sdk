/**
 * Getting-started demo for the KhulnaSoft TypeScript SDK.
 *
 * Run with: pnpm demo  (requires KHULNASOFT_TOKEN for live API calls;
 * offline-safe sections run without it).
 */
import {
  getBlobService,
  getCache,
  parseCron,
  nextRunAfter,
} from '@khulnasoft/khulnasoft';
import { withHeaders, getHeader, ipAddress } from '@khulnasoft/headers';
import { getEnv } from '@khulnasoft/context';

export async function demo(): Promise<string[]> {
  const lines: string[] = [];

  // 1. Request headers context (offline)
  await withHeaders(
    { headers: { 'x-tenant': 'acme' }, ipAddress: '203.0.113.7' },
    async () => {
      lines.push(`tenant=${getHeader('x-tenant')} ip=${ipAddress()}`);
    },
  );

  // 2. Environment (offline)
  lines.push(`region=${getEnv().region ?? 'unset'}`);

  // 3. Runtime cache (offline, in-memory)
  const cache = getCache();
  await cache.set('demo:key', { hello: 'world' }, { ttlSeconds: 60 });
  const hit = await cache.get<{ hello: string }>('demo:key');
  lines.push(`cache=${hit?.hello}`);

  // 4. Cron parsing (offline)
  const cron = parseCron('0 9 * * 1-5');
  const next = nextRunAfter('0 9 * * *');
  lines.push(
    `cron hours=${cron.hour.values.length} next=${next?.toISOString() ?? 'none'}`,
  );

  // 5. Live services — only when a token is configured
  const token = process.env.KHULNASOFT_TOKEN;
  if (token !== undefined) {
    const blob = getBlobService({ token });
    const uploaded = await blob.putText('examples/hello.txt', 'hello sdk');
    lines.push(`blob=${uploaded.pathname}`);
  } else {
    lines.push('blob=skipped (set KHULNASOFT_TOKEN to enable)');
  }

  return lines;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const lines = await demo();
  for (const line of lines) console.log(line);
}
