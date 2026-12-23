import { randomUUID } from 'node:crypto';

import { extractCredentials } from './credentials.js';

export const TELEMETRY_BRIDGE_URL =
  process.env.KHULNASOFT_TELEMETRY_BRIDGE_URL ??
  'https://telemetry.khulnasoft.com/api/khulnasoft-ts/v1/events';

export function isTelemetryEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.KHULNASOFT_TELEMETRY_DISABLED !== '1';
}

export interface TelemetryEvent {
  event: string;
  sessionId: string;
  timestamp: string;
  fields: Record<string, unknown>;
}

export interface TrackOptions {
  userId?: string;
  teamId?: string;
  projectId?: string;
  token?: string;
  [key: string]: unknown;
}

/** Fields whitelisted by the generic telemetry schema. */
const ALLOWED_FIELDS = new Set([
  'access',
  'content_type',
  'size_bytes',
  'duration_ms',
  'status',
  'error',
  'count',
  'method',
  'path',
  'version',
]);

function pickAllowed(fields: Record<string, unknown>): Record<string, unknown> {
  const picked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (ALLOWED_FIELDS.has(key)) picked[key] = value;
  }
  return picked;
}

export interface TelemetryClientOptions {
  sessionId?: string;
  bridgeUrl?: string;
  enabled?: boolean;
  /** Injectable fetch for tests. */
  fetchImpl?: typeof fetch;
  /** Flush threshold; events are sent once this many are buffered. */
  flushThreshold?: number;
}

/** Batches telemetry events and POSTs them to the telemetry bridge. */
export class TelemetryClient {
  readonly sessionId: string;
  private readonly bridgeUrl: string;
  private readonly enabled: boolean;
  private readonly fetchImpl: typeof fetch;
  private readonly flushThreshold: number;
  private events: TelemetryEvent[] = [];
  private flushing: Promise<void> | null = null;

  constructor(options: TelemetryClientOptions = {}) {
    this.sessionId = options.sessionId ?? randomUUID();
    this.bridgeUrl = options.bridgeUrl ?? TELEMETRY_BRIDGE_URL;
    this.enabled = options.enabled ?? isTelemetryEnabled();
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.flushThreshold = options.flushThreshold ?? 20;
  }

  get pendingCount(): number {
    return this.events.length;
  }

  /** Queue a telemetry event. No-op when telemetry is disabled. */
  track(event: string, options: TrackOptions = {}): void {
    if (!this.enabled) return;

    const { token, userId, teamId, projectId, ...fields } = options;
    const credInput: Parameters<typeof extractCredentials>[0] = {};
    if (token !== undefined) credInput.token = token;
    if (userId !== undefined) credInput.userId = userId;
    if (teamId !== undefined) credInput.teamId = teamId;
    if (projectId !== undefined) credInput.projectId = projectId;
    const creds = extractCredentials(credInput);

    this.events.push({
      event,
      sessionId: this.sessionId,
      timestamp: new Date().toISOString(),
      fields: {
        ...pickAllowed(fields),
        ...(creds.userId !== undefined ? { user_id: creds.userId } : {}),
        ...(creds.teamId !== undefined ? { team_id: creds.teamId } : {}),
        ...(creds.projectId !== undefined
          ? { project_id: creds.projectId }
          : {}),
      },
    });

    if (this.events.length >= this.flushThreshold) {
      void this.flush();
    }
  }

  /** Send all buffered events to the bridge. Safe to call concurrently. */
  async flush(): Promise<void> {
    if (this.flushing) return this.flushing;
    const batch = this.events;
    if (batch.length === 0) return;
    this.events = [];
    this.flushing = (async () => {
      try {
        await this.fetchImpl(this.bridgeUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ events: batch }),
        });
      } catch {
        // Telemetry must never break the host application.
      } finally {
        this.flushing = null;
      }
    })();
    return this.flushing;
  }
}
