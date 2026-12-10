import { toClientHeaders } from "@mobile-stack/contracts";
import type { QueryClient } from "@tanstack/query-core";
import { type ApiClient, createApiClient } from "./api/api-client";
import { ApiRequestError } from "./api/api-error";
import { AppUpdateViewModel } from "./features/app-update/app-update-view-model";
import { SessionViewModel } from "./features/session/session-view-model";
import type { AuthGateway } from "./ports/auth-gateway";
import type { LifecycleEvents, PlatformInfo } from "./ports/platform";
import { bindQueryLifecycle, createQueryClient } from "./query/query-client";

export interface ClientCoreAdapters {
  apiBaseUrl: string;
  auth: AuthGateway;
  platform: PlatformInfo;
  lifecycle?: LifecycleEvents;
  fetch?: typeof fetch;
}

export interface ClientCore {
  api: ApiClient;
  queryClient: QueryClient;
  session: SessionViewModel;
  appUpdate: AppUpdateViewModel;
  dispose(): void;
}

/** Client composition root (ADR-004). Platforms supply adapters; everything else is portable. */
export function createClientCore(adapters: ClientCoreAdapters): ClientCore {
  const { auth, platform } = adapters;
  // Assigned below; the handlers only run after construction completes.
  let appUpdate: AppUpdateViewModel | undefined;
  let session: SessionViewModel | undefined;

  // Update-required can come from any query or mutation; one place activates the gate.
  const queryClient = createQueryClient({
    onError: (error) => {
      if (error instanceof ApiRequestError && error.error.code === "update_required") {
        appUpdate?.markUpdateRequired(error.error.minimumSupportedBuild);
      }
    },
  });

  // 401s are handled at the fetch boundary so every API call (query, mutation or direct) is
  // covered, and each request is tagged with the session generation current when it *started*.
  const baseFetch = adapters.fetch ?? globalThis.fetch.bind(globalThis);
  const sessionAwareFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const generation = session?.generation ?? 0;
    const response = await baseFetch(input, init);
    if (response.status === 401) void session?.handleUnauthorized(generation);
    return response;
  }) as typeof fetch;

  const api = createApiClient({
    baseUrl: adapters.apiBaseUrl,
    fetch: sessionAwareFetch,
    headers: async () => ({
      ...toClientHeaders(platform.client),
      ...(await auth.requestHeaders()),
    }),
  });

  appUpdate = new AppUpdateViewModel({ api, queryClient, platform });
  const sessionViewModel = new SessionViewModel({ auth, api, queryClient });
  session = sessionViewModel;
  const unbind = adapters.lifecycle ? bindQueryLifecycle(adapters.lifecycle) : () => undefined;

  return {
    api,
    queryClient,
    session: sessionViewModel,
    appUpdate,
    dispose() {
      unbind();
      queryClient.clear();
    },
  };
}
