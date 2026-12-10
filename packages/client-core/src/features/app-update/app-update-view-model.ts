import { isCancelledError, type QueryClient } from "@tanstack/query-core";
import { proxy, ref } from "valtio/vanilla";
import type { ApiClient } from "#src/api/api-client";
import type { PlatformInfo } from "#src/ports/platform";
import { versionCheckQuery } from "#src/query/queries";

export type AppUpdateStatus = "unknown" | "supported" | "update_required";

export interface AppUpdateState {
  status: AppUpdateStatus;
  minimumSupportedBuild: number | null;
}

interface Deps {
  api: ApiClient;
  queryClient: QueryClient;
  platform: PlatformInfo;
}

/**
 * Central update-required state (ADR-015), set by a version check or by any API response
 * carrying `update_required` (wired in createClientCore).
 *
 * Invariants:
 * - `update_required` is sticky: only `revalidate()` (a fresh, uncached check that started after
 *   the most recent update-required signal) can clear it.
 * - A check that started before a newer update-required signal never overwrites it.
 */
export class AppUpdateViewModel {
  readonly state: AppUpdateState = proxy<AppUpdateState>({
    status: "unknown",
    minimumSupportedBuild: null,
  });
  private readonly deps: Deps;
  /** Incremented on every update-required signal. */
  private generation = 0;

  constructor(deps: Deps) {
    this.deps = ref(deps);
  }

  /** Startup check; may use a cached result. Never clears an existing update-required state. */
  check(): Promise<void> {
    return this.run({ fresh: false });
  }

  /** Explicit fresh check; the only way to leave update_required (e.g. after a policy rollback). */
  revalidate(): Promise<void> {
    return this.run({ fresh: true });
  }

  markUpdateRequired(minimumSupportedBuild: number): void {
    this.generation += 1;
    this.state.status = "update_required";
    this.state.minimumSupportedBuild = minimumSupportedBuild;
  }

  private async run({ fresh }: { fresh: boolean }): Promise<void> {
    const generation = this.generation;
    const query = versionCheckQuery(this.deps.api, this.deps.platform.client);
    if (fresh) {
      // fetchQuery dedupes onto an in-flight request even with staleTime 0. That request may have
      // started before the latest update-required signal, so cancel it and issue a new one.
      await this.deps.queryClient.cancelQueries({ queryKey: query.queryKey, exact: true });
    }
    let result: Awaited<ReturnType<typeof query.queryFn>>;
    try {
      result = await this.deps.queryClient.fetchQuery(fresh ? { ...query, staleTime: 0 } : query);
    } catch (error) {
      if (isCancelledError(error)) return; // superseded by a fresh revalidation
      throw error;
    }

    if (generation !== this.generation) return; // a newer update-required signal arrived meanwhile
    if (result.status === "update_required") {
      this.markUpdateRequired(result.minimumSupportedBuild);
      return;
    }
    if (this.state.status === "update_required" && !fresh) return;
    this.state.status = "supported";
    this.state.minimumSupportedBuild = result.minimumSupportedBuild;
  }
}
