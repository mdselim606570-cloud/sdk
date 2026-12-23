import type { ScheduleExpression, ScheduleTarget } from './models.js';

/** Options accepted by the `@schedule` decorator / `schedule()` call. */
export interface ScheduleOptions {
  /** Cron expression (5 fields) or one-off spec. */
  expression: ScheduleExpression;
  /** Delivery target; defaults to the function itself. */
  target?: ScheduleTarget;
  /** Human-readable name. */
  name?: string;
  /** Max run duration in seconds. */
  maxDurationSeconds?: number;
  /** Regions the schedule may run in. */
  regions?: string[];
}

/** A function registered via `schedule()`. */
export interface RegisteredSchedule<F extends (...args: never[]) => unknown = (...args: never[]) => unknown> {
  /** Stable identifier: `schedule//<moduleHint>//<fnName>`. */
  id: string;
  name: string;
  fn: F;
  options: ScheduleOptions;
  /** Source file the function was defined in, when known. */
  sourceFile?: string;
}

const registry = new Map<string, RegisteredSchedule>();
let counter = 0;

function fnName(fn: (...args: never[]) => unknown): string {
  return fn.name || `anonymous_${++counter}`;
}

function qualifiedId(fn: (...args: never[]) => unknown, name?: string): string {
  const base = name ?? fnName(fn);
  return `schedule//app//${base}`;
}

/**
 * Register a function as a scheduled job. Usable as `@schedule({...})`
 * decorator or `schedule(fn, {...})` direct call. Re-registering the same
 * function name replaces the previous entry (HMR/rerun semantics).
 */
export function schedule<F extends (...args: never[]) => unknown>(
  options: ScheduleOptions,
): (fn: F) => F;
export function schedule<F extends (...args: never[]) => unknown>(
  fn: F,
  options: ScheduleOptions,
): F;
export function schedule<F extends (...args: never[]) => unknown>(
  fnOrOptions: F | ScheduleOptions,
  maybeOptions?: ScheduleOptions,
): F | ((fn: F) => F) {
  if (typeof fnOrOptions === 'function') {
    const fn = fnOrOptions;
    const options = maybeOptions;
    if (options === undefined) {
      throw new TypeError('schedule(fn) requires options as the second argument');
    }
    register(fn, options);
    return fn;
  }
  const options = fnOrOptions;
  return (fn: F) => {
    register(fn, options);
    return fn;
  };
}

function register<F extends (...args: never[]) => unknown>(
  fn: F,
  options: ScheduleOptions,
): void {
  if (options.expression.kind === 'cron' && options.expression.expression.trim() === '') {
    throw new TypeError('cron expression must not be empty');
  }
  const name = options.name ?? fnName(fn);
  const id = qualifiedId(fn, name);
  const registered: RegisteredSchedule<F> = {
    id,
    name,
    fn,
    options,
  };
  registry.set(id, registered as RegisteredSchedule);
}

/** All schedules registered in this process, in registration order. */
export function getRegisteredSchedules(): RegisteredSchedule[] {
  return [...registry.values()];
}

/** Clear the registry (tests / dev reload). */
export function clearRegisteredSchedules(): void {
  registry.clear();
}
