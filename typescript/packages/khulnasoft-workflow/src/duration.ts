/** Duration parsing shared by `sleep()` and `RetryableError`. */

const DURATION_RE =
  /(-?\d+(?:\.\d+)?)\s*(ms|s|seconds?|m|minutes?|h|hours?|d|days?|w|weeks?)/gi;

const DURATION_UNITS: Record<string, number> = {
  ms: 1,
  s: 1_000,
  second: 1_000,
  seconds: 1_000,
  m: 60 * 1_000,
  minute: 60 * 1_000,
  minutes: 60 * 1_000,
  h: 60 * 60 * 1_000,
  hour: 60 * 60 * 1_000,
  hours: 60 * 60 * 1_000,
  d: 24 * 60 * 60 * 1_000,
  day: 24 * 60 * 60 * 1_000,
  days: 24 * 60 * 60 * 1_000,
  w: 7 * 24 * 60 * 60 * 1_000,
  week: 7 * 24 * 60 * 60 * 1_000,
  weeks: 7 * 24 * 60 * 60 * 1_000,
};

export type DurationParam = number | string | Date;

/** Resolve a duration parameter to an absolute `Date`. */
export function parseDurationToDate(param: DurationParam): Date {
  if (typeof param === 'string') {
    const items: number[] = [];
    for (const match of param.matchAll(DURATION_RE)) {
      const amount = Number.parseFloat(match[1]!);
      const unit = match[2]!.toLowerCase();
      const factor = DURATION_UNITS[unit];
      if (factor === undefined) {
        throw new Error(`Invalid duration parameter: ${param}`);
      }
      items.push(amount * factor);
    }
    if (items.length === 0) {
      throw new Error(`Invalid duration parameter: ${param}`);
    }
    const ms = items.reduce((a, b) => a + b, 0);
    if (ms < 0) {
      throw new Error(`Duration parameter must be non-negative: ${param}`);
    }
    return new Date(Date.now() + ms);
  }
  if (typeof param === 'number') {
    if (param < 0) {
      throw new Error(`Duration parameter must be non-negative: ${param}`);
    }
    return new Date(Date.now() + param * 1_000);
  }
  if (param instanceof Date) {
    if (Number.isNaN(param.getTime())) {
      throw new Error('Duration parameter must be a valid date');
    }
    return param;
  }
  throw new Error(`Invalid duration parameter: ${String(param)}`);
}
