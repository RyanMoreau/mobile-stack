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
  // Assigned below; the error handler only runs after construction completes.
  let appUpdate: AppUpdateViewModel | undefined;

  const queryClient = createQueryClient({
    onError: (error) => {
      if (error instanceof ApiRequestError && error.error.code === "update_required") {
        appUpdate?.markUpdateRequired(error.error.minimumSupportedBuild);
      }
    },
  });

  const api = createApiClient({
    baseUrl: adapters.apiBaseUrl,
    ...(adapters.fetch ? { fetch: adapters.fetch } : {}),
    headers: async () => ({
      ...toClientHeaders(platform.client),
      ...(await auth.requestHeaders()),
    }),
  });

  appUpdate = new AppUpdateViewModel({ api, queryClient, platform });
  const session = new SessionViewModel({ auth, api, queryClient });
  const unbind = adapters.lifecycle ? bindQueryLifecycle(adapters.lifecycle) : () => undefined;

  return {
    api,
    queryClient,
    session,
    appUpdate,
    dispose() {
      unbind();
      queryClient.clear();
    },
  };
}
