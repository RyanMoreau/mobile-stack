import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../../platform/http/app-env";
import { HttpError } from "../../platform/http/errors";
import type { Auth } from "./auth";

/** Resolves the session (cookie or bearer via Expo plugin) into `c.var.user`. Never throws. */
export function loadSession(auth: Auth): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    c.set(
      "user",
      session
        ? {
            id: session.user.id,
            email: session.user.email,
            name: session.user.name,
            emailVerified: session.user.emailVerified,
            createdAt: session.user.createdAt,
          }
        : undefined,
    );
    await next();
  };
}

export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (!c.get("user")) throw new HttpError("unauthorized", "Authentication required");
  await next();
};
