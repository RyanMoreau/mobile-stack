import { EmailAddress, SignInInput, SignUpInput } from "@mobile-stack/contracts";
import type { QueryClient } from "@tanstack/query-core";
import { proxy, ref } from "valtio/vanilla";
import type { ApiClient } from "#src/api/api-client";
import { ApiRequestError } from "#src/api/api-error";
import type { AuthFailureCode, AuthGateway, SignOutResult } from "#src/ports/auth-gateway";
import { currentUserQuery } from "#src/query/queries";

/**
 * - unknown:     not yet validated against the server
 * - signedIn:    server confirmed the session
 * - signedOut:   no session, or the server rejected it (401)
 * - unreachable: could not validate (network / 5xx); credentials kept, retry with restore()
 */
export type SessionErrorCode = AuthFailureCode | "invalid_input" | "local_credentials_retained";

export type SessionStatus = "unknown" | "signedIn" | "signedOut" | "unreachable";

export interface SessionState {
  status: SessionStatus;
  pending: boolean;
  error: { code: SessionErrorCode; message: string } | null;
  notice: "verification_sent" | "verification_resent" | null;
  /** Email awaiting verification (workflow state only, used for "resend"). */
  pendingVerificationEmail: string | null;
}

interface Deps {
  auth: AuthGateway;
  api: ApiClient;
  queryClient: QueryClient;
}

const isUnauthorized = (error: unknown) => error instanceof ApiRequestError && error.status === 401;
const isUnreachable = (error: unknown) =>
  error instanceof TypeError || (error instanceof ApiRequestError && error.status >= 500);

/**
 * Session workflow (ADR-003). Holds only UI workflow state; the user record itself lives in the
 * Query cache (`currentUserQuery`) and is never duplicated here (ADR-006).
 *
 * All session-changing operations are serialized, and every operation captures a generation so a
 * slow result (e.g. a restore that resolves after sign-out) can never resurrect a session.
 */
export class SessionViewModel {
  readonly state: SessionState = proxy<SessionState>({
    status: "unknown",
    pending: false,
    error: null,
    notice: null,
    pendingVerificationEmail: null,
  });
  private readonly deps: Deps;
  private queue: Promise<unknown> = Promise.resolve();
  private sessionGeneration = 0;

  /**
   * Increments whenever the session identity changes (sign-in, sign-out, invalidation). API calls
   * record it when they start, so a late 401 from a previous session can't sign out the next one.
   */
  get generation(): number {
    return this.sessionGeneration;
  }

  constructor(deps: Deps) {
    this.deps = ref(deps);
  }

  /** Validate stored credentials against the server. Never trusts cached user data. */
  restore(): Promise<void> {
    return this.serialized(() => this.validate());
  }

  signIn(input: unknown): Promise<boolean> {
    const parsed = SignInInput.safeParse(input);
    if (!parsed.success)
      return Promise.resolve(this.fail("invalid_input", "Enter a valid email and password."));
    return this.serialized(() =>
      this.withPending(async () => {
        const result = await this.deps.auth.signIn(parsed.data);
        if (result.ok) this.sessionGeneration += 1; // a new session identity starts here
        if (!result.ok) {
          if (result.code === "email_not_verified")
            this.state.pendingVerificationEmail = parsed.data.email;
          return this.fail(result.code, result.message);
        }
        await this.validate();
        return this.state.status === "signedIn";
      }),
    );
  }

  signUp(input: unknown): Promise<boolean> {
    const parsed = SignUpInput.safeParse(input);
    if (!parsed.success) {
      return Promise.resolve(
        this.fail("invalid_input", parsed.error.issues[0]?.message ?? "Invalid input."),
      );
    }
    return this.serialized(() =>
      this.withPending(async () => {
        const result = await this.deps.auth.signUp(parsed.data);
        if (!result.ok) return this.fail(result.code, result.message);
        this.state.notice = "verification_sent";
        this.state.pendingVerificationEmail = parsed.data.email;
        return true;
      }),
    );
  }

  resendVerification(): Promise<boolean> {
    const email = EmailAddress.safeParse(this.state.pendingVerificationEmail);
    if (!email.success)
      return Promise.resolve(this.fail("invalid_input", "Enter your email address first."));
    return this.withPending(async () => {
      const result = await this.deps.auth.resendVerification(email.data);
      if (!result.ok) return this.fail(result.code, result.message);
      this.state.notice = "verification_resent";
      return true;
    });
  }

  /** Always ends signed out locally, even offline. `revoked` reports whether the server confirmed. */
  signOut(): Promise<SignOutResult> {
    return this.serialized(async () => {
      this.sessionGeneration += 1;
      this.state.pending = true;
      try {
        const result = await this.deps.auth.signOut();
        await this.clearAccountData();
        this.state.status = "signedOut";
        if (!result.localCleared) this.reportRetainedCredentials();
        return result;
      } finally {
        this.state.pending = false;
      }
    });
  }

  /**
   * Central handler for a 401 from any query or mutation while signed in: the server no longer
   * accepts the session (expired/revoked), so forget it locally and drop cached account data.
   */
  handleUnauthorized(requestGeneration: number): Promise<void> {
    const current = () =>
      this.state.status === "signedIn" && requestGeneration === this.sessionGeneration;
    if (!current()) return Promise.resolve(); // stale 401 from an earlier session, or not signed in
    return this.serialized(async () => {
      if (!current()) return;
      this.sessionGeneration += 1;
      const { cleared } = await this.deps.auth.forgetLocalSession();
      if (!cleared) this.reportRetainedCredentials();
      await this.clearAccountData();
      this.state.status = "signedOut";
    });
  }

  clearMessages(): void {
    this.state.error = null;
    this.state.notice = null;
  }

  private async validate(): Promise<void> {
    const generation = this.sessionGeneration;
    try {
      // Fresh and fail-fast: the UI offers an explicit retry when the server is unreachable.
      await this.deps.queryClient.fetchQuery({
        ...currentUserQuery(this.deps.api),
        staleTime: 0,
        retry: false,
      });
      if (generation === this.sessionGeneration) this.state.status = "signedIn";
    } catch (error) {
      if (generation !== this.sessionGeneration) return;
      if (isUnauthorized(error)) {
        const { cleared } = await this.deps.auth.forgetLocalSession();
        if (!cleared) this.reportRetainedCredentials();
        await this.clearAccountData();
        this.state.status = "signedOut";
      } else if (isUnreachable(error)) {
        this.state.status = "unreachable";
      } else {
        // e.g. update_required (handled by AppUpdateViewModel) or a contract violation: surface it.
        throw error;
      }
    }
  }

  private reportRetainedCredentials(): void {
    this.state.error = {
      code: "local_credentials_retained",
      message:
        "You're signed out, but this device couldn't remove your saved sign-in. Restart the app and sign out again.",
    };
  }

  private async clearAccountData(): Promise<void> {
    await this.deps.queryClient.cancelQueries();
    // Never let one account's cached data be visible to the next (ADR-006).
    this.deps.queryClient.clear();
  }

  private serialized<T>(operation: () => Promise<T>): Promise<T> {
    const run = this.queue.then(operation, operation);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async withPending(action: () => Promise<boolean>): Promise<boolean> {
    this.state.pending = true;
    this.state.error = null;
    this.state.notice = null;
    try {
      return await action();
    } finally {
      this.state.pending = false;
    }
  }

  private fail(code: SessionErrorCode, message: string): false {
    this.state.error = { code, message };
    return false;
  }
}
