/**
 * Custom value types on the wire, on the `Instance` rail.
 *
 * Mirrors the Python SDK's `workflow/_internal/serde.py`: registered
 * classes serialize to `{ classId, data }` payloads that both SDK sides
 * can revive through a shared registry keyed by `classId`.
 */

export const CLASS_ID_PREFIX = 'class//';

export interface SerializableRegistration<T = unknown> {
  classId: string;
  serialize: (value: T) => unknown;
  deserialize: (data: unknown) => T;
}

/** One side's view of the serializable-class registry. */
export class Registry {
  readonly byClassId = new Map<string, SerializableRegistration>();
  private readonly byClass = new Map<unknown, string>();
  private resolved = new Map<unknown, string | null>();
  /** Types the wire codec carries natively — resolution stops here. */
  readonly native = new Set<unknown>([
    String,
    Number,
    Boolean,
    BigInt,
    Date,
    RegExp,
    Array,
    Object,
    Map,
    Set,
    ArrayBuffer,
    Uint8Array,
  ]);

  registration(classId: string): SerializableRegistration | undefined {
    return this.byClassId.get(classId);
  }

  add<T>(cls: new (...args: never[]) => T, reg: SerializableRegistration<T>): void {
    this.byClassId.set(reg.classId, reg as SerializableRegistration);
    this.byClass.set(cls, reg.classId);
    this.resolved = new Map();
  }

  /** Find the registration for a value's constructor, walking the chain. */
  resolve(value: unknown): SerializableRegistration | undefined {
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
      return undefined;
    }
    const ctor = (value as object).constructor as unknown;
    if (ctor === undefined || this.native.has(ctor)) return undefined;
    if (this.resolved.has(ctor)) {
      const classId = this.resolved.get(ctor);
      return classId == null ? undefined : this.byClassId.get(classId);
    }
    // Walk prototype chain for a registered ancestor.
    let proto: object | null = value as object;
    let found: SerializableRegistration | undefined;
    while (proto !== null && proto !== Object.prototype) {
      const c = (proto as { constructor?: unknown }).constructor;
      const classId = c !== undefined ? this.byClass.get(c) : undefined;
      if (classId !== undefined) {
        found = this.byClassId.get(classId);
        break;
      }
      proto = Object.getPrototypeOf(proto) as object | null;
    }
    this.resolved.set(ctor, found?.classId ?? null);
    return found;
  }
}

const defaultRegistry = new Registry();
let currentRegistry: Registry = defaultRegistry;

/** The registry in effect (swapped by `withRegistry` for sandbox scopes). */
export function currentRegistryInstance(): Registry {
  return currentRegistry;
}

/** Run `fn` with an alternate registry (sandbox boundary). */
export function withRegistry<T>(registry: Registry, fn: () => T): T {
  const previous = currentRegistry;
  currentRegistry = registry;
  try {
    return fn();
  } finally {
    currentRegistry = previous;
  }
}

/** Default `classId` for a class: `class//<moduleHint>//<name>`. */
export function defaultClassId(cls: { name: string }, moduleHint = 'app'): string {
  return `${CLASS_ID_PREFIX}${moduleHint}//${cls.name}`;
}

export interface SerializableOptions<T> {
  classId?: string;
  serialize?: (value: T) => unknown;
  deserialize?: (data: unknown) => T;
}

/**
 * Register a class so its instances can cross the wire. Re-registering a
 * `classId` replaces the previous entry (sandboxes re-import modules).
 */
export function registerSerializable<T>(
  cls: new (...args: never[]) => T,
  options: SerializableOptions<T> = {},
): void {
  const proto = cls.prototype as Record<string, unknown> | undefined;
  const serialize =
    options.serialize ??
    (proto?.['_workflow_serialize'] as
      | ((this: T) => unknown)
      | undefined)?.bind?.(undefined as never);

  let ser: (value: T) => unknown;
  if (options.serialize !== undefined) {
    ser = options.serialize;
  } else {
    const method = proto?.['_workflowSerialize'] ?? proto?.['_workflow_serialize'];
    if (typeof method === 'function') {
      ser = (value: T) =>
        (method as (this: T) => unknown).call(value);
    } else {
      throw new TypeError(
        `${cls.name} needs a serialize function or _workflowSerialize method`,
      );
    }
  }

  let de: (data: unknown) => T;
  if (options.deserialize !== undefined) {
    de = options.deserialize;
  } else {
    const stat = (cls as unknown as Record<string, unknown>)[
      '_workflowDeserialize'
    ] ?? (cls as unknown as Record<string, unknown>)['_workflow_deserialize'];
    if (typeof stat === 'function') {
      de = (data: unknown) =>
        (stat as (data: unknown) => T).call(cls, data);
    } else {
      throw new TypeError(
        `${cls.name} needs a deserialize function or static _workflowDeserialize`,
      );
    }
  }

  void serialize;
  currentRegistry.add(cls, {
    classId: options.classId ?? defaultClassId(cls),
    serialize: ser,
    deserialize: de,
  });
}

/** Decorator/factory form of {@link registerSerializable}. */
export function serializable<T>(
  options?: SerializableOptions<T>,
): (target: new (...args: never[]) => T) => new (...args: never[]) => T;
export function serializable<T>(
  cls: new (...args: never[]) => T,
  options?: SerializableOptions<T>,
): new (...args: never[]) => T;
export function serializable<T>(
  clsOrOptions?: (new (...args: never[]) => T) | SerializableOptions<T>,
  maybeOptions: SerializableOptions<T> = {},
):
  | (new (...args: never[]) => T)
  | ((target: new (...args: never[]) => T) => new (...args: never[]) => T) {
  if (typeof clsOrOptions === 'function') {
    registerSerializable(clsOrOptions, maybeOptions);
    return clsOrOptions;
  }
  const options = clsOrOptions ?? {};
  return (target: new (...args: never[]) => T) => {
    registerSerializable(target, options);
    return target;
  };
}

/** devalue reducer for the `Instance` tag; undefined when unregistered. */
export function reduceInstance(value: unknown): unknown {
  const registration = currentRegistry.resolve(value);
  if (registration === undefined) return undefined;
  try {
    return {
      classId: registration.classId,
      data: registration.serialize(value),
    };
  } catch (error) {
    throw new Error(
      `${registration.classId} could not be written: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** devalue reviver for the `Instance` tag; throws on unknown classId. */
export function reviveInstance(value: unknown): unknown {
  if (
    typeof value !== 'object' ||
    value === null ||
    typeof (value as { classId?: unknown }).classId !== 'string'
  ) {
    throw new Error(`malformed Instance payload: ${JSON.stringify(value)}`);
  }
  const payload = value as { classId: string; data?: unknown };
  const registration = currentRegistry.registration(payload.classId);
  if (registration === undefined) {
    throw new Error(
      `unknown class '${payload.classId}'; register it with @serializable`,
    );
  }
  try {
    return registration.deserialize(payload.data);
  } catch (error) {
    throw new Error(
      `${payload.classId} could not be read back: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** Suggestion appended when a value cannot be serialized. */
export function registrationHint(value: unknown): string {
  if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
    const ctor = (value as object).constructor;
    if (ctor !== undefined && ctor !== Object) {
      return ` Register ${(ctor as { name?: string }).name ?? 'value'} with @serializable to send it.`;
    }
  }
  return '';
}

/** Built-in registrations for standard types devalue can't carry. */
export function registerBuiltins(registry: Registry = defaultRegistry): void {
  const prev = currentRegistry;
  currentRegistry = registry;
  try {
    registerSerializable(URL as unknown as new (...args: never[]) => URL, {
      classId: `${CLASS_ID_PREFIX}url`,
      serialize: (u) => u.toString(),
      deserialize: (d) => new URL(d as string),
    });
    registerSerializable(RegExp as unknown as new (...args: never[]) => RegExp, {
      classId: `${CLASS_ID_PREFIX}regexp`,
      serialize: (r) => ({ source: r.source, flags: r.flags }),
      deserialize: (d) => {
        const o = d as { source: string; flags: string };
        return new RegExp(o.source, o.flags);
      },
    });
  } finally {
    currentRegistry = prev;
  }
}

registerBuiltins(defaultRegistry);
