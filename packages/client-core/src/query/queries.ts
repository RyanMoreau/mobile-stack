import {
  type ClientInfo,
  CurrentUserResponse,
  VersionCheckResponse,
} from "@mobile-stack/contracts";
import type { ApiClient } from "#src/api/api-client";
import { unwrap } from "#src/api/api-error";

/** Central query keys; invalidate through these, never with ad-hoc arrays. */
export const queryKeys = {
  all: ["app"] as const,
  currentUser: () => [...queryKeys.all, "account", "me"] as const,
  versionCheck: (client: Pick<ClientInfo, "platform" | "build">) =>
    [...queryKeys.all, "system", "version-check", client.platform, client.build] as const,
};

/** Thin option factories over Hono RPC (ADR-006). Usable with query-core and React Query alike. */
export function currentUserQuery(api: ApiClient) {
  return {
    queryKey: queryKeys.currentUser(),
    queryFn: async () => (await unwrap(await api.v1.me.$get(), CurrentUserResponse)).user,
  };
}

export function versionCheckQuery(api: ApiClient, client: Pick<ClientInfo, "platform" | "build">) {
  return {
    queryKey: queryKeys.versionCheck(client),
    queryFn: async () =>
      unwrap(
        await api.v1["version-check"].$get({
          query: { platform: client.platform, build: String(client.build) },
        }),
        VersionCheckResponse,
      ),
    staleTime: 5 * 60_000,
  };
}
