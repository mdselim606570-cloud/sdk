export interface RetryPolicy {
  /** Maximum number of retries after the initial attempt. Default 0. */
  retries?: number;
  /** Retry on network errors (fetch rejections). Default true. */
  retryOnNetworkError?: boolean;
  /** Predicate deciding whether a response should be retried. */
  retryOnResponse?: (response: Response) => boolean;
  /** Base backoff in seconds for exponential delay. Default 0.1. */
  backoffBase?: number;
  /** Maximum backoff in seconds. Default 2.0. */
  backoffMax?: number;
}

export const DEFAULT_RETRY_POLICY: Required<Omit<RetryPolicy, 'retryOnResponse'>> & {
  retryOnResponse?: (response: Response) => boolean;
} = {
  retries: 0,
  retryOnNetworkError: true,
  backoffBase: 0.1,
  backoffMax: 2.0,
};

/** Compute the delay in ms before retry attempt `attempt` (0-based). */
export function retryDelayMs(policy: RetryPolicy, attempt: number): number {
  const base = policy.backoffBase ?? DEFAULT_RETRY_POLICY.backoffBase;
  const max = policy.backoffMax ?? DEFAULT_RETRY_POLICY.backoffMax;
  return Math.min(base * 2 ** attempt * 1000, max * 1000);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
