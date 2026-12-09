import { expoClient } from "@better-auth/expo/client";
import type { AuthFailureCode, AuthGateway, AuthResult } from "@mobile-stack/client-core";
import { createAuthClient } from "better-auth/react";
import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";

interface BetterAuthError {
  status: number;
  code?: string | undefined;
  message?: string | undefined;
}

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

/**
 * Better Auth Expo adapter (ADR-012): session cookie persisted in SecureStore (ADR-002).
 * The only place the app touches the auth SDK; client-core sees the AuthGateway port.
 */
export function createBetterAuthGateway(options: { apiUrl: string; scheme: string }): AuthGateway {
  const client = createAuthClient({
    baseURL: options.apiUrl,
    plugins: [
      expoClient({ scheme: options.scheme, storagePrefix: options.scheme, storage: SecureStore }),
    ],
  });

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
    signIn: (input) => guard(() => client.signIn.email(input)),
    async signOut() {
      await client.signOut().catch(() => undefined);
    },
    async requestHeaders(): Promise<Record<string, string>> {
      const cookie = await client.getCookie();
      return cookie ? { cookie } : {};
    },
  };
}
