import { expoClient } from "@better-auth/expo/client";
import type {
  AuthFailureCode,
  AuthGateway,
  AuthResult,
  SignOutResult,
} from "@mobile-stack/client-core";
import { createAuthClient } from "better-auth/react";
import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";

interface BetterAuthError {
  status: number;
  code?: string | undefined;
  message?: string | undefined;
}

const REVOKE_TIMEOUT_MS = 5_000;
/** Better Auth Expo stores values in chunks (`key.N` or `key.<slot>.N`) when they exceed SecureStore limits. */
const MAX_CHUNKS = 100;

function toFailure(error: BetterAuthError): AuthResult {
  const code: AuthFailureCode =
    error.status === 401
      ? "invalid_credentials"
      : error.status === 403
        ? "email_not_verified"
        : error.status === 422 || error.code === "USER_ALREADY_EXISTS"
          ? "user_exists"
          : error.status === 429
            ? "rate_limited"
            : "unknown";
  return { ok: false, code, message: error.message ?? "Something went wrong. Try again." };
}

/** Resolve `work`, or reject after `ms`. The timer is always cleared, so nothing lingers. */
async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expiry = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  try {
    return await Promise.race([work, expiry]);
  } finally {
    clearTimeout(timer);
  }
}

/** Delete a stored value and any chunk keys the Expo plugin may have written for it. Never throws. */
/** A stored value that holds no credential (deleted, or emptied by the Expo plugin). */
const isEmpty = (value: string | null) => value === null || value === "" || value === "{}";

/**
 * Delete a stored value and any chunk keys the Expo plugin may have written for it, then read
 * everything back. Never throws; returns whether the value is verifiably gone.
 */
async function deleteStoredValue(key: string): Promise<boolean> {
  const keys = [key];
  for (const prefix of [`${key}.`, `${key}.0.`, `${key}.1.`]) {
    for (let i = 0; i < MAX_CHUNKS; i++) {
      const chunkKey = `${prefix}${i}`;
      const value = await SecureStore.getItemAsync(chunkKey).catch(() => null);
      if (value === null) break;
      keys.push(chunkKey);
    }
  }
  let cleared = true;
  for (const k of keys) {
    await SecureStore.deleteItemAsync(k).catch(() => undefined);
    const remaining = await SecureStore.getItemAsync(k).catch(() => "unreadable");
    if (!isEmpty(remaining)) cleared = false;
  }
  return cleared;
}

/**
 * Better Auth Expo adapter (ADR-012): session cookie persisted in SecureStore (ADR-002).
 * The only place the app touches the auth SDK; client-core sees the AuthGateway port.
 */
export function createBetterAuthGateway(options: {
  apiUrl: string;
  scheme: string;
  fetch?: typeof fetch;
}): AuthGateway {
  const storagePrefix = options.scheme;
  const client = createAuthClient({
    baseURL: options.apiUrl,
    ...(options.fetch ? { fetchOptions: { customFetchImpl: options.fetch } } : {}),
    plugins: [expoClient({ scheme: options.scheme, storagePrefix, storage: SecureStore })],
  });

  // Key names used by @better-auth/expo for the session cookie and cached session payload.
  const localKeys = [`${storagePrefix}_cookie`, `${storagePrefix}_session_data`];
  /**
   * In-process kill switch: once signed out, credentials are never sent again until the next
   * successful sign-in, even if SecureStore failed to delete them.
   */
  let credentialsRevokedLocally = false;
  const forgetLocalSession = async (): Promise<{ cleared: boolean }> => {
    credentialsRevokedLocally = true;
    let cleared = true;
    for (const key of localKeys) {
      if (!(await deleteStoredValue(key))) cleared = false;
    }
    return { cleared };
  };

  const guard = async (
    op: () => Promise<{ error: BetterAuthError | null }>,
  ): Promise<AuthResult> => {
    try {
      const { error } = await op();
      return error ? toFailure(error) : { ok: true };
    } catch {
      return {
        ok: false,
        code: "network",
        message: "Can't reach the server. Check your connection.",
      };
    }
  };

  return {
    signUp: (input) =>
      guard(() => client.signUp.email({ ...input, callbackURL: Linking.createURL("/") })),
    async signIn(input) {
      const result = await guard(() => client.signIn.email(input));
      if (result.ok) credentialsRevokedLocally = false;
      return result;
    },
    resendVerification: (email) =>
      guard(() => client.sendVerificationEmail({ email, callbackURL: Linking.createURL("/") })),

    /**
     * Remote revocation is best effort (offline, timeout, server error). Local credential removal
     * is unconditional and verified; if the device refuses to delete, `localCleared` is false and
     * credentials are still never sent again in this process.
     */
    async signOut(): Promise<SignOutResult> {
      let revoked = false;
      try {
        const { error } = await withTimeout(client.signOut(), REVOKE_TIMEOUT_MS);
        revoked = !error;
      } catch {
        revoked = false;
      }
      const { cleared } = await forgetLocalSession();
      return { revoked, localCleared: cleared };
    },
    forgetLocalSession,

    async requestHeaders(): Promise<Record<string, string>> {
      if (credentialsRevokedLocally) return {};
      const cookie = await client.getCookie();
      return cookie ? { cookie } : {};
    },
  };
}
