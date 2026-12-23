import { describe, expect, it } from 'vitest';

import { CronTabError, cron, nextRunAfter, parseCron } from './index.js';

describe('parseCron', () => {
  it('parses a standard expression', () => {
    const cron = parseCron('*/15 9-17 * * 1-5');
    expect(cron.minute.values).toEqual([0, 15, 30, 45]);
    expect(cron.hour.values[0]).toBe(9);
    expect(cron.hour.values.at(-1)).toBe(17);
    expect(cron.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
  });

  it('normalizes sunday 7 to 0', () => {
    expect(parseCron('0 0 * * 7').dayOfWeek.values).toEqual([0]);
  });

  it('rejects malformed expressions', () => {
    expect(() => parseCron('* * *')).toThrow(CronTabError);
    expect(() => parseCron('61 * * * *')).toThrow(CronTabError);
    expect(() => parseCron('x * * * *')).toThrow(CronTabError);
  });
});

describe('nextRunAfter', () => {
  it('finds the next matching minute', () => {
    const from = new Date('2025-01-06T09:00:00Z'); // Monday
    const next = nextRunAfter('0 10 * * 1', from);
    expect(next?.toISOString()).toBe('2025-01-06T10:00:00.000Z');
  });

  it('returns null for impossible schedules', () => {
    // Feb 31 never occurs
    expect(nextRunAfter('0 0 31 2 *', new Date('2025-01-01T00:00:00Z'))).toBeNull();
  });
});

describe('cron', () => {
  it('schedule returns a cancelable handle', () => {
    const tab = cron();
    const handle = tab.schedule('* * * * *', () => {});
    expect(() => handle.cancel()).not.toThrow();
  });
});
