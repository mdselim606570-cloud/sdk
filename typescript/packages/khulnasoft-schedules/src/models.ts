/** Schedule domain models mirroring the Python schedules SDK. */

export enum ScheduleState {
  Active = 'active',
  Paused = 'paused',
  Completed = 'completed',
  Failed = 'failed',
}

export enum ScheduleSource {
  Code = 'code',
  Api = 'api',
  Dashboard = 'dashboard',
}

/** A recurring cron schedule expression (validated fields). */
export interface CronSchedule {
  kind: 'cron';
  /** Canonical 5-field cron expression. */
  expression: string;
}

/** A one-off schedule at an absolute time or after a delay. */
export interface OneOffSchedule {
  kind: 'oneoff';
  /** ISO 8601 timestamp, or delay in seconds. */
  at: string | number;
}

export type ScheduleExpression = CronSchedule | OneOffSchedule;

/** Where a schedule's payload is delivered. */
export type ScheduleTarget =
  | { kind: 'queue'; queue: string; message?: unknown }
  | { kind: 'function'; functionId: string; payload?: unknown }
  | { kind: 'path'; path: string; method?: string; body?: unknown };

/** Full schedule descriptor returned by the API. */
export interface Schedule {
  id: string;
  state: ScheduleState;
  source: ScheduleSource;
  expression: ScheduleExpression;
  target?: ScheduleTarget;
  name?: string;
  nextRunAt?: string;
  lastRunAt?: string;
  createdAt?: string;
}

export function isActive(schedule: Schedule): boolean {
  return schedule.state === ScheduleState.Active;
}
