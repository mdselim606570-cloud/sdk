import { describe, expect, it } from 'vitest';

import { getRegisteredSchedules, schedule, clearRegisteredSchedules } from './registry.js';

describe('schedule registry', () => {
  it('registers via decorator-factory form', () => {
    clearRegisteredSchedules();
    function dailyReport() {
      return 'ok';
    }
    const decorated = schedule({
      expression: { kind: 'cron', expression: '0 9 * * *' },
      name: 'daily-report',
    })(dailyReport);
    expect(decorated).toBe(dailyReport);
    const regs = getRegisteredSchedules();
    expect(regs).toHaveLength(1);
    expect(regs[0]!.name).toBe('daily-report');
    expect(regs[0]!.id).toContain('daily-report');
    expect(regs[0]!.fn()).toBe('ok');
  });

  it('registers via direct call form', () => {
    clearRegisteredSchedules();
    function cleanup() {}
    const returned = schedule(cleanup, {
      expression: { kind: 'oneoff', at: 3600 },
    });
    expect(returned).toBe(cleanup);
    expect(getRegisteredSchedules()[0]!.options.expression.kind).toBe('oneoff');
  });

  it('replaces entries with the same name', () => {
    clearRegisteredSchedules();
    function job() {}
    schedule(job, { expression: { kind: 'oneoff', at: 1 }, name: 'j' });
    function job2() {}
    schedule(job2, { expression: { kind: 'oneoff', at: 2 }, name: 'j' });
    expect(getRegisteredSchedules()).toHaveLength(1);
  });

  it('rejects empty cron expressions', () => {
    clearRegisteredSchedules();
    expect(() =>
      schedule(() => {}, {
        expression: { kind: 'cron', expression: '   ' },
      }),
    ).toThrow(TypeError);
  });
});
