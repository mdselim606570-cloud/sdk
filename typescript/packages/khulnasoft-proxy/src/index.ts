/**
 * HTTP proxy primitives: a framework-agnostic request/response wrapper
 * and a handler signature for proxy middleware.
 */

export interface ProxyRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: unknown;
}

export interface ProxyResponse {
  status: number;
  headers?: Record<string, string>;
  body?: unknown;
}

/** Convert a WHATWG `Request` into a {@link ProxyRequest}. */
export async function toProxyRequest(request: Request): Promise<ProxyRequest> {
  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });
  const result: ProxyRequest = {
    method: request.method,
    url: request.url,
    headers,
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const text = await request.text();
    if (text !== '') {
      try {
        result.body = JSON.parse(text);
      } catch {
        result.body = text;
      }
    }
  }
  return result;
}

/** Convert a {@link ProxyResponse} into a WHATWG `Response`. */
export function toWebResponse(response: ProxyResponse): Response {
  let body: RequestInit['body'] | null = null;
  if (response.body !== undefined) {
    body =
      typeof response.body === 'string'
        ? response.body
        : JSON.stringify(response.body);
  }
  const headers = new Headers(response.headers);
  if (
    body !== null &&
    typeof response.body === 'object' &&
    !headers.has('content-type')
  ) {
    headers.set('content-type', 'application/json');
  }
  return new Response(body, { status: response.status, headers });
}

/** Handler invoked for each proxied request. */
export type ProxyHandler = (
  request: ProxyRequest,
) => Promise<ProxyResponse> | ProxyResponse;

export interface Proxy {
  handle(request: Request): Promise<Response>;
}

/** Create a {@link Proxy} backed by a handler. */
export function createProxy(handler: ProxyHandler): Proxy {
  return {
    async handle(request: Request): Promise<Response> {
      const proxyRequest = await toProxyRequest(request);
      const response = await handler(proxyRequest);
      return toWebResponse(response);
    },
  };
}
