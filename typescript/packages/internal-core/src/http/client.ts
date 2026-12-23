import {
  KhulnasoftApiError,
  KhulnasoftTimeoutError,
} from '../errors.js';
import { DEFAULT_API_BASE_URL, DEFAULT_TIMEOUT_MS } from './config.js';
import {
  DEFAULT_RETRY_POLICY,
  retryDelayMs,
  sleep,
  type RetryPolicy,
} from './retry.js';

export interface ClientOptions {
  /** API base URL. Defaults to `DEFAULT_API_BASE_URL` or `KHULNASOFT_API_URL`. */
  baseUrl?: string;
  /** Bearer token / API key sent as `Authorization: Bearer`. */
  token?: string;
  /** Request timeout in milliseconds. Default `DEFAULT_TIMEOUT_MS`. */
  timeoutMs?: number;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Retry policy for transient failures. */
  retry?: RetryPolicy;
  /** Injectable fetch implementation (defaults to global `fetch`). */
  fetchImpl?: typeof fetch;
}

export interface RequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: RequestInit['body'];
  query?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export class KhulnasoftClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly defaultTimeoutMs: number;
  private readonly defaultHeaders: Record<string, string>;
  private readonly retry: RetryPolicy;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.baseUrl =
      options.baseUrl ??
      process.env.KHULNASOFT_API_URL ??
      DEFAULT_API_BASE_URL;
    if (options.token !== undefined) this.token = options.token;
    this.defaultTimeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.defaultHeaders = { ...options.headers };
    this.retry = { ...DEFAULT_RETRY_POLICY, ...options.retry };
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  /** Build a full URL from a path, appending query params. */
  url(path: string, query?: RequestOptions['query']): string {
    const base = this.baseUrl.replace(/\/$/, '');
    const url = new URL(`${base}${path.startsWith('/') ? path : `/${path}`}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private buildHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers(this.defaultHeaders);
    if (this.token !== undefined) {
      headers.set('authorization', `Bearer ${this.token}`);
    }
    if (extra) {
      for (const [key, value] of Object.entries(extra)) {
        headers.set(key, value);
      }
    }
    return headers;
  }

  /**
   * Perform an HTTP request with timeout, auth, and retry handling.
   * Returns the parsed JSON body (or `undefined` for empty/204 responses).
   */
  async request<T = unknown>(
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const url = this.url(path, options.query);
    const method = options.method ?? 'GET';
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const maxAttempts = 1 + (this.retry.retries ?? 0);

    let lastError: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (attempt > 0) {
        await sleep(retryDelayMs(this.retry, attempt - 1));
      }
      try {
        const response = await this.fetchOnce(url, method, options, timeoutMs);
        if (this.retry.retryOnResponse?.(response)) {
          lastError = new KhulnasoftApiError(
            response.status,
            `retryable response ${response.status}`,
          );
          continue;
        }
        return await this.parseResponse<T>(response);
      } catch (err) {
        lastError = err;
        const retryable =
          err instanceof TypeError || // fetch network error
          (err instanceof KhulnasoftApiError &&
            this.retry.retryOnResponse !== undefined);
        if (!retryable || attempt === maxAttempts - 1) break;
        if (err instanceof KhulnasoftApiError) {
          // response-based retries already counted above; don't double-retry
          break;
        }
      }
    }
    throw lastError;
  }

  private async fetchOnce(
    url: string,
    method: string,
    options: RequestOptions,
    timeoutMs: number,
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onAbort = () => controller.abort();
    options.signal?.addEventListener('abort', onAbort, { once: true });
    try {
      return await this.fetchImpl(url, {
        method,
        headers: this.buildHeaders(options.headers),
        body: options.body ?? null,
        signal: controller.signal,
      });
    } catch (err) {
      if (controller.signal.aborted && !options.signal?.aborted) {
        throw new KhulnasoftTimeoutError(
          `Request to ${url} timed out after ${timeoutMs}ms`,
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onAbort);
    }
  }

  private async parseResponse<T>(response: Response): Promise<T> {
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    let body: unknown;
    if (text !== '') {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    if (!response.ok) {
      const message =
        typeof body === 'object' && body !== null && 'message' in body
          ? String((body as { message: unknown }).message)
          : `Request failed with status ${response.status}`;
      throw new KhulnasoftApiError(response.status, message, body);
    }
    return body as T;
  }

  /** Perform a request and return the raw `Response` (no body parsing). */
  async requestRaw(
    path: string,
    options: RequestOptions = {},
  ): Promise<Response> {
    const url = this.url(path, options.query);
    const method = options.method ?? 'GET';
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const response = await this.fetchOnce(url, method, options, timeoutMs);
    if (!response.ok) {
      const text = await response.text();
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        // keep text body
      }
      const message =
        typeof body === 'object' && body !== null && 'message' in body
          ? String((body as { message: unknown }).message)
          : `Request failed with status ${response.status}`;
      throw new KhulnasoftApiError(response.status, message, body);
    }
    return response;
  }

  get<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  post<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'POST' });
  }

  put<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PUT' });
  }

  patch<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'PATCH' });
  }

  delete<T = unknown>(path: string, options?: RequestOptions): Promise<T> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }
}
