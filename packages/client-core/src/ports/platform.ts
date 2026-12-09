import type { ClientInfo } from "@mobile-stack/contracts";

/** Static facts about the running client, sent as compatibility headers (ADR-015). */
export interface PlatformInfo {
  readonly client: ClientInfo;
}

/** App lifecycle signals that drive Query refetching (ADR-006). Each returns an unsubscribe. */
export interface LifecycleEvents {
  onOnlineChange(listener: (online: boolean) => void): () => void;
  onFocusChange(listener: (focused: boolean) => void): () => void;
}
