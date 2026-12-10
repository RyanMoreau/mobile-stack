import type { SignInInput, SignUpInput } from "@mobile-stack/contracts";

export type AuthFailureCode =
  | "invalid_credentials"
  | "email_not_verified"
  | "user_exists"
  | "rate_limited"
  | "network"
  | "unknown";

export type AuthResult = { ok: true } | { ok: false; code: AuthFailureCode; message: string };

export interface SignOutResult {
  /** Whether the server confirmed the session was revoked. */
  revoked: boolean;
  /**
   * Whether persisted credentials were verifiably removed from the device. When false, the
   * adapter must still stop sending them for the rest of this process.
   */
  localCleared: boolean;
}

/**
 * Identity operations, implemented per platform (e.g. Better Auth Expo client + SecureStore).
 * Core never sees how credentials are stored (ADR-004, ADR-012).
 */
export interface AuthGateway {
  signUp(input: SignUpInput): Promise<AuthResult>;
  signIn(input: SignInInput): Promise<AuthResult>;
  /**
   * Best-effort remote revocation, then **unconditional** removal of local credentials.
   * Must never throw and must clear local credentials even when offline.
   */
  signOut(): Promise<SignOutResult>;
  /**
   * Remove local credentials only (e.g. after the server reports the session invalid). Never
   * throws; reports whether removal was verified. Credentials are not sent again either way.
   */
  forgetLocalSession(): Promise<{ cleared: boolean }>;
  /** Ask the server to re-send the verification email. Responses never reveal whether the account exists. */
  resendVerification(email: string): Promise<AuthResult>;
  /** Credential headers to attach to API requests (e.g. Cookie on native). */
  requestHeaders(): Promise<Record<string, string>>;
}
