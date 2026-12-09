import type { SignInInput, SignUpInput } from "@mobile-stack/contracts";

export type AuthFailureCode =
  | "invalid_credentials"
  | "email_not_verified"
  | "user_exists"
  | "rate_limited"
  | "network"
  | "unknown";

export type AuthResult = { ok: true } | { ok: false; code: AuthFailureCode; message: string };

/**
 * Identity operations, implemented per platform (e.g. Better Auth Expo client + SecureStore).
 * Core never sees how credentials are stored (ADR-004, ADR-012).
 */
export interface AuthGateway {
  signUp(input: SignUpInput): Promise<AuthResult>;
  signIn(input: SignInInput): Promise<AuthResult>;
  signOut(): Promise<void>;
  /** Credential headers to attach to API requests (e.g. Cookie on native). */
  requestHeaders(): Promise<Record<string, string>>;
}
