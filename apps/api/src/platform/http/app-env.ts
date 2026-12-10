import type { ClientInfo } from "@mobile-stack/contracts";
import type { Logger } from "#src/platform/logging/logger";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  createdAt: Date;
}

/** Hono context variables available to every route. */
export interface AppEnv {
  Variables: {
    requestId: string;
    logger: Logger;
    clientInfo: ClientInfo | undefined;
    user: AuthenticatedUser | undefined;
  };
}
