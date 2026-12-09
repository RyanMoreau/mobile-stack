import type { AppType } from "@mobile-stack/api";
import { hc } from "hono/client";

export interface ApiClientOptions {
  baseUrl: string;
  fetch?: typeof fetch;
  /** Evaluated per request so auth/version headers are always current. */
  headers: () => Promise<Record<string, string>>;
}

/** Typed Hono RPC client. `AppType` is a type-only import; no server code is bundled (ADR-008). */
export function createApiClient({ baseUrl, fetch, headers }: ApiClientOptions) {
  return hc<AppType>(baseUrl, { ...(fetch ? { fetch } : {}), headers });
}

export type ApiClient = ReturnType<typeof createApiClient>;
