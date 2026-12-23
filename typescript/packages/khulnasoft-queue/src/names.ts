export const VQS_NAME_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * A VQS-safe name that should not be sanitized again. Mirrors Python's
 * `SanitizedName`: plain strings get reversibly encoded, `SanitizedName`
 * values pass through untouched.
 */
export class SanitizedName {
  readonly value: string;

  constructor(value: string) {
    if (value === '') {
      throw new Error('name must be a non-empty string');
    }
    if (!VQS_NAME_PATTERN.test(value)) {
      throw new Error(
        `Invalid queue name: '${value}'; must match ${VQS_NAME_PATTERN}`,
      );
    }
    this.value = value;
  }

  toString(): string {
    return this.value;
  }

  valueOf(): string {
    return this.value;
  }
}

// Keep in sync with @khulnasoft/build-utils lambda.ts sanitizeConsumerName.
function sanitizeNameInternal(name: string): string {
  let result = '';
  for (const char of name) {
    if (char === '_') {
      result += '__';
    } else if (char === '.') {
      result += '_D';
    } else if (char === '/') {
      result += '_S';
    } else if (/^[A-Za-z0-9-]$/.test(char)) {
      result += char;
    } else {
      result += `_${char.codePointAt(0)!.toString(16).padStart(2, '0').toUpperCase()}`;
    }
  }
  if (result === '') {
    throw new Error('name must be a non-empty string');
  }
  return result;
}

/** Return a VQS-safe name marker for arbitrary input. */
export function sanitizeName(name: string | SanitizedName): SanitizedName {
  if (name instanceof SanitizedName) return name;
  return new SanitizedName(sanitizeNameInternal(name));
}

/** Validate a name, returning it as a string. */
export function validateName(
  name: unknown,
  field = 'name',
): string {
  const raw =
    name instanceof SanitizedName
      ? name.value
      : typeof name === 'object' && name !== null && 'name' in name
        ? String((name as { name: unknown }).name)
        : name;
  if (raw instanceof SanitizedName) return raw.value;
  if (typeof raw !== 'string' || raw === '') {
    throw new Error(`${field} must be a non-empty string`);
  }
  if (!VQS_NAME_PATTERN.test(raw)) {
    throw new Error(
      `Invalid queue ${field}: '${raw}'; must match ${VQS_NAME_PATTERN}`,
    );
  }
  return raw;
}

/** Validate a topic name. */
export function validateTopicName(topic: unknown): string {
  return validateName(topic, 'topic');
}

/** Validate a subscription pattern (`*` or a VQS name, optionally `*`-suffixed). */
export function validateSubscriptionPattern(topic: string): string {
  if (topic === '*') return topic;
  const topicName = topic.endsWith('*') ? topic.slice(0, -1) : topic;
  if (!VQS_NAME_PATTERN.test(topicName)) {
    throw new Error(`Invalid queue topic: '${topic}'; must match ${VQS_NAME_PATTERN}`);
  }
  return topic;
}

/** Sanitize an arbitrary name into a `SanitizedName`. */
export function normalizeName(
  name: string | SanitizedName,
  field = 'name',
): SanitizedName {
  if (name instanceof SanitizedName) return name;
  if (name === '') {
    throw new Error(`${field} must be a non-empty string`);
  }
  return sanitizeName(name);
}
