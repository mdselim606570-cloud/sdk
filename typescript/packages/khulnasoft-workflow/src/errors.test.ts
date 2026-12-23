import { describe, expect, it } from 'vitest';

import { parseDurationToDate } from './duration.js';
import {
  FatalError,
  HookConflictError,
  HookDisposedError,
  RemoteError,
  RetryableError,
  StepCancelledError,
} from './errors.js';
import { encodeValue, decodePayload, FrameDecoder } from './streams.js';

function roundTrip(value: unknown): unknown {
  const frame = encodeValue(value);
  const decoder = new FrameDecoder();
  const payloads = [...decoder.feed(frame)];
  decoder.finish();
  return decodePayload(payloads[0]!);
}

describe('parseDurationToDate', () => {
  it('parses duration strings and numbers', () => {
    const before = Date.now();
    const d = parseDurationToDate('500ms');
    expect(d.getTime()).toBeGreaterThanOrEqual(before + 500);
    const s = parseDurationToDate(2);
    expect(s.getTime()).toBeGreaterThanOrEqual(before + 2000);
    expect(() => parseDurationToDate('bogus')).toThrow(/Invalid duration/);
    expect(() => parseDurationToDate(-1)).toThrow(/non-negative/);
    expect(parseDurationToDate(new Date(0)).getTime()).toBe(0);
  });
});

describe('error classes', () => {
  it('carries tokens, names and retry times', () => {
    expect(new HookConflictError('t', 'r1').conflictingRunId).toBe('r1');
    expect(new HookDisposedError('t').token).toBe('t');
    expect(new RemoteError('m', { name: 'Weird' }).name).toBe('Weird');
    expect(new RetryableError('wait').retryAt.getTime()).toBeGreaterThan(
      Date.now(),
    );
    expect(new StepCancelledError()).toBeInstanceOf(FatalError);
  });
});

describe('error serde round-trips', () => {
  it('preserves builtins, custom errors and retry metadata', () => {
    const typeError = roundTrip(new TypeError('bad type'));
    expect(typeError).toBeInstanceOf(TypeError);
    expect((typeError as TypeError).message).toBe('bad type');

    const fatal = roundTrip(new FatalError('stop'));
    expect(fatal).toBeInstanceOf(FatalError);

    const cancelled = roundTrip(new StepCancelledError());
    expect(cancelled).toBeInstanceOf(StepCancelledError);

    const retryable = roundTrip(
      new RetryableError('rate limited', { retryAfter: 5 }),
    );
    expect(retryable).toBeInstanceOf(RetryableError);
    expect((retryable as RetryableError).retryAt.getTime()).toBeGreaterThan(
      Date.now() + 4_000,
    );
  });

  it('revives hook conflicts and foreign errors', () => {
    const conflict = roundTrip(
      new HookConflictError('tok', 'wrun_other'),
    ) as HookConflictError;
    expect(conflict).toBeInstanceOf(HookConflictError);
    expect(conflict.token).toBe('tok');
    expect(conflict.conflictingRunId).toBe('wrun_other');

    const foreign = new RemoteError('kaput', { name: 'EvalError' });
    foreign.wireTag = 'EvalError';
    foreign.wirePayload = { message: 'kaput', name: 'EvalError', extra: 1 };
    const revived = roundTrip(foreign) as RemoteError;
    expect(revived).toBeInstanceOf(RemoteError);
    expect(revived.name).toBe('EvalError');
    expect(revived.wireTag).toBe('EvalError');
    expect(revived.wirePayload?.extra).toBe(1);
  });

  it('unknown error classes become RemoteError', () => {
    class WeirdError extends Error {}
    const revived = roundTrip(new WeirdError('mystery')) as RemoteError;
    expect(revived).toBeInstanceOf(RemoteError);
    expect(revived.name).toBe('WeirdError');
    expect(revived.message).toBe('mystery');
  });
});
