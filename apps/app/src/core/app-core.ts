import { type ClientCore, createClientCore } from "@mobile-stack/client-core";
import { createBetterAuthGateway } from "../adapters/better-auth-gateway";
import { createPlatformInfo, nativeLifecycle } from "../adapters/platform";
import { appConfig } from "../config";

let instance: ClientCore | undefined;

/** App composition root: platform adapters in, portable core out (ADR-004). */
export function getAppCore(): ClientCore {
  instance ??= createClientCore({
    apiBaseUrl: appConfig.apiUrl,
    auth: createBetterAuthGateway({ apiUrl: appConfig.apiUrl, scheme: appConfig.scheme }),
    platform: createPlatformInfo(),
    lifecycle: nativeLifecycle,
  });
  return instance;
}
