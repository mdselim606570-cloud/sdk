import { utf16CodeUnitLength } from './utils.js';

export const RESERVED_ATTRIBUTE_KEY_PREFIX = '$';
/** Max length of an attribute key, in UTF-16 code units. */
export const ATTRIBUTE_KEY_MAX_LENGTH = 256;
/** Max length of an attribute value, in UTF-8 bytes. */
export const ATTRIBUTE_VALUE_MAX_BYTES = 256;
/** Max number of attributes on a single run, counted after the merge. */
export const ATTRIBUTE_MAX_PER_RUN = 64;

export class AttributeValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AttributeValidationError';
  }
}

export function validateKey(key: string, allowReserved = false): void {
  if (key === '') {
    throw new AttributeValidationError('Attribute key must not be empty');
  }
  const length = utf16CodeUnitLength(key);
  if (length > ATTRIBUTE_KEY_MAX_LENGTH) {
    throw new AttributeValidationError(
      `Attribute key length ${length} exceeds limit ${ATTRIBUTE_KEY_MAX_LENGTH}: ${key.slice(0, 32)}...`,
    );
  }
  if (!allowReserved && key.startsWith(RESERVED_ATTRIBUTE_KEY_PREFIX)) {
    throw new AttributeValidationError(
      `Attribute key '${key}' starts with reserved prefix '${RESERVED_ATTRIBUTE_KEY_PREFIX}'`,
    );
  }
}

export function validateValue(value: string | null | undefined): void {
  if (value === null || value === undefined) return;
  const length = new TextEncoder().encode(value).length;
  if (length > ATTRIBUTE_VALUE_MAX_BYTES) {
    throw new AttributeValidationError(
      `Attribute value byte length ${length} exceeds limit ${ATTRIBUTE_VALUE_MAX_BYTES}`,
    );
  }
}

/**
 * Validate a batch of `[key, value]` changes against existing keys.
 * `null`/`undefined` values unset the key.
 */
export function validateAttributeChanges(
  changes: Iterable<readonly [string, string | null | undefined]>,
  options: { existingKeys?: Iterable<string>; allowReserved?: boolean } = {},
): void {
  const seen = new Set<string>();
  const mergedKeys = new Set(options.existingKeys ?? []);
  const allowReserved = options.allowReserved ?? false;
  for (const [key, value] of changes) {
    validateKey(key, allowReserved);
    validateValue(value);
    if (seen.has(key)) {
      throw new AttributeValidationError(
        `Attribute key '${key}' appears more than once in the same batch`,
      );
    }
    seen.add(key);
    if (value === null || value === undefined) {
      mergedKeys.delete(key);
    } else {
      mergedKeys.add(key);
    }
  }
  if (mergedKeys.size > ATTRIBUTE_MAX_PER_RUN) {
    throw new AttributeValidationError(
      `Run attribute count would exceed limit: ${mergedKeys.size} > ${ATTRIBUTE_MAX_PER_RUN} `,
    );
  }
}

/** The post-merge map. Does not mutate `existing`. */
export function applyAttributeChanges(
  existing: Record<string, string> | null | undefined,
  changes: Iterable<readonly [string, string | null | undefined]>,
): Record<string, string> {
  const merged: Record<string, string> = { ...(existing ?? {}) };
  for (const [key, value] of changes) {
    if (value === null || value === undefined) {
      delete merged[key];
    } else {
      merged[key] = value;
    }
  }
  return merged;
}
