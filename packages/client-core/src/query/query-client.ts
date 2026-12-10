import {
  focusManager,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from "@tanstack/query-core";
import { ApiRequestError } from "#src/api/api-error";
import type { LifecycleEvents } from "#src/ports/platform";

/**
 * Retry only transient failures (ADR-006): 5xx responses and network errors (fetch rejects
 * with TypeError). 4xx responses and contract violations are deterministic.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 3) return false;
  if (error instanceof ApiRequestError) return error.status >= 500;
  return error instanceof TypeError;
}

export function createQueryClient(options: { onError: (error: unknown) => void }): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: options.onError }),
    mutationCache: new MutationCache({ onError: options.onError }),
    defaultOptions: {
      queries: { retry: shouldRetry, staleTime: 30_000 },
      // Mutations are not assumed idempotent; opt in per mutation with an idempotency key.
      mutations: { retry: false },
    },
  });
}

/** Wire platform connectivity/focus into Query's managers. Returns an unbind function. */
export function bindQueryLifecycle(events: LifecycleEvents): () => void {
  onlineManager.setEventListener((setOnline) => events.onOnlineChange(setOnline));
  focusManager.setEventListener((setFocused) => events.onFocusChange(setFocused));
  return () => {
    onlineManager.setEventListener(() => undefined);
    focusManager.setEventListener(() => undefined);
  };
}
