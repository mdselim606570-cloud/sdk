/** Duration coercion helpers. Durations are milliseconds internally. */

export type DurationInput = number | Date;

/** Coerce a number of seconds (or ms when `unit` is 'ms') to milliseconds. */
export function coerceDurationMs(value: number, unit: 's' | 'ms' = 's'): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new TypeError('duration must be a finite number');
  }
  return unit === 'ms' ? value : value * 1000;
}

/** Parse an optional duration input; returns `undefined` for nullish input. */
export function parseDurationMs(
  value: DurationInput | null | undefined,
  unit: 's' | 'ms' = 's',
): number | undefined {
  if (value == null) return undefined;
  if (value instanceof Date) return value.getTime();
  return coerceDurationMs(value, unit);
}

/** Parse a required duration input; throws when missing. */
export function parseRequiredDurationMs(
  value: DurationInput | null | undefined,
  unit: 's' | 'ms' = 's',
): number {
  const parsed = parseDurationMs(value, unit);
  if (parsed === undefined) throw new TypeError('duration is required');
  return parsed;
}

/** Convert milliseconds to a seconds float. */
export function msToSeconds(ms: number): number {
  return ms / 1000;
}

/** Convert seconds to milliseconds. */
export function secondsToMs(seconds: number): number {
  return seconds * 1000;
}
