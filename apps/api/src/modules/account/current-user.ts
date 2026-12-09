import type { CurrentUser } from "@mobile-stack/contracts";
import type { AuthenticatedUser } from "../../platform/http/app-env";

/** Project the identity into the public DTO. Never spread internal rows into responses. */
export function toCurrentUser(user: AuthenticatedUser): CurrentUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt.toISOString(),
  };
}
