import type { QueryClient } from "@tanstack/query-core";
import { proxy, ref } from "valtio/vanilla";
import type { ApiClient } from "../../api/api-client";
import type { PlatformInfo } from "../../ports/platform";
import { versionCheckQuery } from "../../query/queries";

export type AppUpdateStatus = "unknown" | "supported" | "update_required";

export interface AppUpdateState {
  status: AppUpdateStatus;
  minimumSupportedBuild: number | null;
}

/**
 * Central update-required state (ADR-015). Set either by an explicit version check or by
 * any API response carrying `update_required` (wired in createClientCore).
 */
export class AppUpdateViewModel {
  readonly state: AppUpdateState = proxy<AppUpdateState>({
    status: "unknown",
    minimumSupportedBuild: null,
  });
  private readonly deps: { api: ApiClient; queryClient: QueryClient; platform: PlatformInfo };

  constructor(deps: { api: ApiClient; queryClient: QueryClient; platform: PlatformInfo }) {
    this.deps = ref(deps);
  }

  async check(): Promise<void> {
    const result = await this.deps.queryClient.fetchQuery(
      versionCheckQuery(this.deps.api, this.deps.platform.client),
    );
    this.state.status = result.status;
    this.state.minimumSupportedBuild = result.minimumSupportedBuild;
  }

  markUpdateRequired(minimumSupportedBuild: number): void {
    this.state.status = "update_required";
    this.state.minimumSupportedBuild = minimumSupportedBuild;
  }
}
