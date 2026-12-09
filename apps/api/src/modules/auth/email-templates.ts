import type { EmailMessage } from "../../platform/email/email-port";

// Plain, unbranded copy. Product/brand voice is not yet defined; replace when it is.
export function verificationEmail(to: string, url: string): EmailMessage {
  return {
    to,
    subject: "Verify your email address",
    text: `Confirm your email address by opening this link:\n\n${url}\n\nIf you did not create an account, ignore this email.`,
  };
}

export function passwordResetEmail(to: string, url: string): EmailMessage {
  return {
    to,
    subject: "Reset your password",
    text: `Reset your password by opening this link:\n\n${url}\n\nIf you did not request this, ignore this email.`,
  };
}
