import { SignInInput, SignUpInput } from "@mobile-stack/contracts";
import type { QueryClient } from "@tanstack/query-core";
import { proxy, ref } from "valtio/vanilla";
import type { ApiClient } from "../../api/api-client";
import { ApiRequestError } from "../../api/api-error";
import type { AuthFailureCode, AuthGateway } from "../../ports/auth-gateway";
import { currentUserQuery } from "../../query/queries";

export type SessionStatus = "unknown" | "signedOut" | "signedIn";

export interface SessionState {
  status: SessionStatus;
  pending: boolean;
  error: { code: AuthFailureCode | "invalid_input"; message: string } | null;
  notice: "verification_sent" | null;
}

/**
 * Session workflow (ADR-003). Holds only UI workflow state; the user record itself lives in
 * the Query cache (`currentUserQuery`) and is never duplicated here (ADR-006).
 */
export class SessionViewModel {
  readonly state: SessionState = proxy<SessionState>({
    status: "unknown",
    pending: false,
    error: null,
    notice: null,
  });
  private readonly deps: { auth: AuthGateway; api: ApiClient; queryClient: QueryClient };

  constructor(deps: { auth: AuthGateway; api: ApiClient; queryClient: QueryClient }) {
    this.deps = ref(deps);
  }

  /** Determine whether stored credentials still map to a valid session. */
  async restore(): Promise<void> {
    try {
      await this.deps.queryClient.fetchQuery(currentUserQuery(this.deps.api));
      this.state.status = "signedIn";
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        this.state.status = "signedOut";
        return;
      }
      // Unknown failure (network, update required): don't claim signed-out; surface it.
      this.state.status = "signedOut";
      throw error;
    }
  }

  async signIn(input: unknown): Promise<boolean> {
    const parsed = SignInInput.safeParse(input);
    if (!parsed.success) return this.fail("invalid_input", "Enter a valid email and password.");
    return this.run(async () => {
      const result = await this.deps.auth.signIn(parsed.data);
      if (!result.ok) return this.fail(result.code, result.message);
      await this.restore();
      return true;
    });
  }

  async signUp(input: unknown): Promise<boolean> {
    const parsed = SignUpInput.safeParse(input);
    if (!parsed.success) {
      return this.fail("invalid_input", parsed.error.issues[0]?.message ?? "Invalid input.");
    }
    return this.run(async () => {
      const result = await this.deps.auth.signUp(parsed.data);
      if (!result.ok) return this.fail(result.code, result.message);
      this.state.notice = "verification_sent";
      return true;
    });
  }

  async signOut(): Promise<void> {
    await this.run(async () => {
      await this.deps.auth.signOut();
      return true;
    });
    // Never let one account's cached data be visible to the next (ADR-006).
    this.deps.queryClient.clear();
    this.state.status = "signedOut";
  }

  clearMessages(): void {
    this.state.error = null;
    this.state.notice = null;
  }

  private async run(action: () => Promise<boolean>): Promise<boolean> {
    this.state.pending = true;
    this.state.error = null;
    this.state.notice = null;
    try {
      return await action();
    } finally {
      this.state.pending = false;
    }
  }

  private fail(code: AuthFailureCode | "invalid_input", message: string): false {
    this.state.error = { code, message };
    return false;
  }
}
