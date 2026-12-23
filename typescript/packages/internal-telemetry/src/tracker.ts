import { TelemetryClient, type TrackOptions } from './client.js';

let client: TelemetryClient | null | undefined;

/** Get or create the shared telemetry client singleton. */
export function getClient(): TelemetryClient | null {
  if (client !== undefined) return client;
  try {
    client = new TelemetryClient();
  } catch {
    client = null;
  }
  return client;
}

/** Track a telemetry event through the shared client. */
export function track(event: string, attrs: TrackOptions = {}): void {
  try {
    getClient()?.track(event, attrs);
  } catch {
    // Telemetry must never break the host application.
  }
}

/**
 * Decorate a function so each successful call emits `event` telemetry.
 * Field `duration_ms` is recorded automatically.
 */
export function telemetry<TArgs extends unknown[], TResult>(
  event: string,
  fn: (...args: TArgs) => Promise<TResult>,
): (...args: TArgs) => Promise<TResult> {
  return async (...args: TArgs) => {
    const start = Date.now();
    try {
      const result = await fn(...args);
      track(event, { status: 'ok', duration_ms: Date.now() - start });
      return result;
    } catch (err) {
      track(event, {
        status: 'error',
        duration_ms: Date.now() - start,
        error: err instanceof Error ? err.name : 'unknown',
      });
      throw err;
    }
  };
}
