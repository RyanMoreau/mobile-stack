import type { ClientInfo, ClientPlatform } from "@mobile-stack/contracts";

export interface VersionPolicy {
  minimumSupportedBuild: Record<ClientPlatform, number>;
}

export type VersionDecision =
  | { status: "supported"; minimumSupportedBuild: number }
  | { status: "update_required"; minimumSupportedBuild: number };

/** Pure compatibility rule (ADR-015). Raise minimums only after the replacement build is live in stores. */
export function evaluateClient(
  policy: VersionPolicy,
  client: Pick<ClientInfo, "platform" | "build">,
): VersionDecision {
  const minimumSupportedBuild = policy.minimumSupportedBuild[client.platform];
  return client.build < minimumSupportedBuild
    ? { status: "update_required", minimumSupportedBuild }
    : { status: "supported", minimumSupportedBuild };
}
