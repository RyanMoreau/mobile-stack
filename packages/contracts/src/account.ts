import { z } from "zod";

/**
 * The signed-in identity as exposed to clients. Deliberately a projection: database
 * rows and auth-provider internals never cross this boundary (ADR-007, ADR-012).
 */
export const CurrentUser = z.object({
  id: z.string().min(1),
  email: z.email(),
  name: z.string(),
  emailVerified: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type CurrentUser = z.infer<typeof CurrentUser>;

export const CurrentUserResponse = z.object({ user: CurrentUser });
export type CurrentUserResponse = z.infer<typeof CurrentUserResponse>;

/** Shared form rules so the app validates with the same constraints the server enforces. */
export const EmailAddress = z.email().max(254);
export const Password = z.string().min(12).max(128);
export const DisplayName = z.string().trim().min(1).max(80);

export const SignInInput = z.object({ email: EmailAddress, password: z.string().min(1) });
export type SignInInput = z.infer<typeof SignInInput>;

export const SignUpInput = z.object({ name: DisplayName, email: EmailAddress, password: Password });
export type SignUpInput = z.infer<typeof SignUpInput>;
