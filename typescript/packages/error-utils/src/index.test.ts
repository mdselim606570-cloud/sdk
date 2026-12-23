import { describe, expect, it } from 'vitest';

import {
  CommandError,
  NotFoundError,
  SdkError,
  ValidationError,
  errorCode,
  errorMessage,
  isError,
} from './index.js';

describe('SdkError', () => {
  it('carries code, link, buildLog and cause', () => {
    const cause = new Error('root');
    const err = new SdkError('boom', {
      code: 'X',
      link: 'https://example.com/docs',
      buildLog: ['line1'],
      cause,
    });
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('SdkError');
    expect(err.code).toBe('X');
    expect(err.link).toBe('https://example.com/docs');
    expect(err.buildLog).toEqual(['line1']);
    expect(err.cause).toBe(cause);
  });
});

describe('subclasses', () => {
  it('default codes', () => {
    expect(new ValidationError('v').code).toBe('VALIDATION_ERROR');
    expect(new NotFoundError('n').code).toBe('NOT_FOUND');
    const cmd = new CommandError('c', { command: 'tsc', exitCode: 2 });
    expect(cmd.command).toBe('tsc');
    expect(cmd.exitCode).toBe(2);
  });
});

describe('helpers', () => {
  it('isError / errorCode / errorMessage', () => {
    expect(isError(new Error())).toBe(true);
    expect(isError('x')).toBe(false);
    expect(errorCode(new ValidationError('v'))).toBe('VALIDATION_ERROR');
    expect(errorCode({ code: 42 })).toBeUndefined();
    expect(errorMessage(new Error('m'))).toBe('m');
    expect(errorMessage('plain')).toBe('plain');
  });
});
