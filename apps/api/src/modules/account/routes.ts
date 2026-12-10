import type { CurrentUserResponse } from "@mobile-stack/contracts";
import { Hono } from "hono";
import { requireUser } from "#src/modules/auth/session";
import type { AppEnv } from "#src/platform/http/app-env";
import { toCurrentUser } from "./current-user";

export function accountRoutes() {
  return new Hono<AppEnv>().get("/me", requireUser, (c) => {
    // requireUser guarantees presence; narrow without a non-null assertion.
    const user = c.get("user");
    if (!user) throw new Error("unreachable");
    return c.json({ user: toCurrentUser(user) } satisfies CurrentUserResponse, 200);
  });
}
