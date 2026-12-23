/** Shared errors for KhulnaSoft TypeScript SDK services. */

export class KhulnasoftError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'KhulnasoftError';
  }
}

export class KhulnasoftSessionError extends KhulnasoftError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'KhulnasoftSessionError';
  }
}

export class KhulnasoftSessionClosedError extends KhulnasoftSessionError {
  constructor(message = 'SDK session is closed') {
    super(message);
    this.name = 'KhulnasoftSessionClosedError';
  }
}

export class KhulnasoftServiceOptionsError extends KhulnasoftSessionError {
  constructor(message: string) {
    super(message);
    this.name = 'KhulnasoftServiceOptionsError';
  }
}

export class KhulnasoftApiError extends KhulnasoftError {
  readonly status: number;
  readonly body?: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = 'KhulnasoftApiError';
    this.status = status;
    if (body !== undefined) this.body = body;
  }
}

export class KhulnasoftTimeoutError extends KhulnasoftError {
  constructor(message = 'Request timed out') {
    super(message);
    this.name = 'KhulnasoftTimeoutError';
  }
}

export function isKhulnasoftError(err: unknown): err is KhulnasoftError {
  return err instanceof KhulnasoftError;
}
