import type { CurrentUserResponse } from "@mobile-stack/contracts";
import { Hono } from "hono";
import type { AppEnv } from "../../platform/http/app-env";
import { requireUser } from "../auth/session";
import { toCurrentUser } from "./current-user";

export function accountRoutes() {
  return new Hono<AppEnv>().get("/me", requireUser, (c) => {
    // requireUser guarantees presence; narrow without a non-null assertion.
    const user = c.get("user");
    if (!user) throw new Error("unreachable");
    return c.json({ user: toCurrentUser(user) } satisfies CurrentUserResponse, 200);
  });
}
