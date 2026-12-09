import type { LifecycleEvents, PlatformInfo } from "@mobile-stack/client-core";
import * as Application from "expo-application";
import * as Network from "expo-network";
import { AppState, Platform } from "react-native";

export function createPlatformInfo(): PlatformInfo {
  const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";
  const build = Number.parseInt(Application.nativeBuildVersion ?? "0", 10);
  return {
    client: {
      appVersion: Application.nativeApplicationVersion ?? "0.0.0",
      build: Number.isFinite(build) ? build : 0,
      platform,
    },
  };
}

/** React Native connectivity + foreground signals for TanStack Query (ADR-006). */
export const nativeLifecycle: LifecycleEvents = {
  onOnlineChange(listener) {
    const sub = Network.addNetworkStateListener((state) => listener(state.isConnected !== false));
    return () => sub.remove();
  },
  onFocusChange(listener) {
    const sub = AppState.addEventListener("change", (state) => listener(state === "active"));
    return () => sub.remove();
  },
};
