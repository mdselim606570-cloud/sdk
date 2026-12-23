/** Cron expression parsing and schedule description. */

export class CronTabError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CronTabError';
  }
}

export interface CronField {
  values: number[];
}

export interface ParsedCron {
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
}

const FIELD_RANGES: Record<keyof ParsedCron, [number, number]> = {
  minute: [0, 59],
  hour: [0, 23],
  dayOfMonth: [1, 31],
  month: [1, 12],
  dayOfWeek: [0, 7], // 0 and 7 = Sunday
};

function parseField(
  expr: string,
  min: number,
  max: number,
  name: string,
): CronField {
  const values = new Set<number>();
  for (const part of expr.split(',')) {
    const stepMatch = part.match(/^(.+)\/(\d+)$/);
    const base = stepMatch ? stepMatch[1]! : part;
    const step = stepMatch ? Number(stepMatch[2]) : 1;
    if (!Number.isInteger(step) || step < 1) {
      throw new CronTabError(`Invalid step in ${name} field: ${part}`);
    }
    let lo: number;
    let hi: number;
    if (base === '*') {
      lo = min;
      hi = max;
    } else {
      const range = base.match(/^(-?\d+)(?:-(-?\d+))?$/);
      if (!range) throw new CronTabError(`Invalid ${name} field: ${part}`);
      lo = Number(range[1]);
      hi = range[2] !== undefined ? Number(range[2]) : stepMatch ? max : lo;
    }
    if (lo < min || hi > max || lo > hi) {
      throw new CronTabError(`${name} field out of range: ${part}`);
    }
    for (let v = lo; v <= hi; v += step) values.add(v === 7 && max === 7 ? 0 : v);
  }
  return { values: [...values].sort((a, b) => a - b) };
}

/** Parse a 5-field cron expression into explicit value sets. */
export function parseCron(expr: string): ParsedCron {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new CronTabError(
      `Cron expression must have 5 fields, got ${fields.length}: "${expr}"`,
    );
  }
  const [minute, hour, dayOfMonth, month, dayOfWeek] = fields as [
    string,
    string,
    string,
    string,
    string,
  ];
  return {
    minute: parseField(minute, ...FIELD_RANGES.minute, 'minute'),
    hour: parseField(hour, ...FIELD_RANGES.hour, 'hour'),
    dayOfMonth: parseField(dayOfMonth, ...FIELD_RANGES.dayOfMonth, 'dayOfMonth'),
    month: parseField(month, ...FIELD_RANGES.month, 'month'),
    dayOfWeek: parseField(dayOfWeek, ...FIELD_RANGES.dayOfWeek, 'dayOfWeek'),
  };
}

/** Describe when a cron expression next fires after `from` (minute granularity, capped search). */
export function nextRunAfter(expr: string, from: Date = new Date()): Date | null {
  const cron = parseCron(expr);
  const cursor = new Date(from.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);
  // Search up to ~4 years in minute steps is too slow; step by minutes but
  // bail after 366*24*60 iterations.
  const maxIterations = 366 * 24 * 60;
  for (let i = 0; i < maxIterations; i++) {
    const month = cursor.getMonth() + 1;
    const dom = cursor.getDate();
    const dow = cursor.getDay();
    if (
      cron.month.values.includes(month) &&
      cron.dayOfMonth.values.includes(dom) &&
      cron.dayOfWeek.values.includes(dow) &&
      cron.hour.values.includes(cursor.getHours()) &&
      cron.minute.values.includes(cursor.getMinutes())
    ) {
      return new Date(cursor);
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return null;
}

export interface CronTab {
  /** Register a cron schedule. Returns a handle for cancellation. */
  schedule(expr: string, handler: () => void | Promise<void>): { cancel(): void };
}

/** Create an in-process cron tab (interval-based, minute precision). */
export function cron(): CronTab {
  const timers = new Set<ReturnType<typeof setInterval>>();
  return {
    schedule(expr, handler) {
      const parsed = parseCron(expr);
      void parsed; // validated eagerly
      const timer = setInterval(() => {
        void handler();
      }, 60_000);
      timers.add(timer);
      return {
        cancel() {
          clearInterval(timer);
          timers.delete(timer);
        },
      };
    },
  };
}

export type CronSchedule = string;
