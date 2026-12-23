import { describe, expect, it } from 'vitest';

import {
  defaultClassId,
  reduceInstance,
  registerSerializable,
  registrationHint,
  reviveInstance,
  serializable,
  withRegistry,
  Registry,
} from './serde.js';

class Point {
  constructor(
    public x: number,
    public y: number,
  ) {}
  _workflowSerialize() {
    return { x: this.x, y: this.y };
  }
  static _workflowDeserialize(data: unknown): Point {
    const d = data as { x: number; y: number };
    return new Point(d.x, d.y);
  }
}

describe('serializable registry', () => {
  it('round-trips a registered class through reduce/revive', () => {
    registerSerializable(Point, { classId: 'class//test//Point' });
    const point = new Point(1, 2);
    const wire = reduceInstance(point) as { classId: string; data: unknown };
    expect(wire.classId).toBe('class//test//Point');
    expect(wire.data).toEqual({ x: 1, y: 2 });
    const back = reviveInstance(wire) as Point;
    expect(back).toBeInstanceOf(Point);
    expect(back.x).toBe(1);
  });

  it('serializable() works as a decorator', () => {
    class Money {
      constructor(public cents: number) {}
      serialize = undefined;
    }
    // use explicit fns since Money lacks hooks
    const decorated = serializable(Money, {
      classId: 'class//test//Money',
      serialize: (m) => ({ cents: m.cents }),
      deserialize: (d) => new Money((d as { cents: number }).cents),
    });
    expect(decorated).toBe(Money);
    const wire = reduceInstance(new Money(500)) as { classId: string };
    expect(wire.classId).toBe('class//test//Money');
  });

  it('declines unregistered values and unknown classIds throw', () => {
    class Nope {}
    expect(reduceInstance(new Nope())).toBeUndefined();
    expect(() => reviveInstance({ classId: 'class//nope' })).toThrow(
      /unknown class/,
    );
    expect(() => reviveInstance({})).toThrow(/malformed Instance/);
  });

  it('scopes registrations with withRegistry', () => {
    const sandbox = new Registry();
    class Sandboxed {
      constructor(public v: string) {}
    }
    registerSerializable(Sandboxed, {
      classId: 'class//sb//X',
      serialize: (s) => ({ v: s.v }),
      deserialize: (d) => new Sandboxed((d as { v: string }).v),
    });
    // registered into default registry — inside withRegistry it's invisible
    withRegistry(sandbox, () => {
      expect(reduceInstance(new Sandboxed('a'))).toBeUndefined();
    });
    expect(reduceInstance(new Sandboxed('a'))).toBeDefined();
  });

  it('builtins round-trip URL', () => {
    const wire = reduceInstance(new URL('https://x.test/a')) as {
      classId: string;
    };
    expect(wire.classId).toBe('class//url');
    const back = reviveInstance(wire) as URL;
    expect(back.href).toBe('https://x.test/a');
  });

  it('defaultClassId and registrationHint', () => {
    expect(defaultClassId(Point, 'mod')).toBe('class//mod//Point');
    expect(registrationHint(new (class Foo {})())).toContain('@serializable');
    expect(registrationHint(42)).toBe('');
  });
});
