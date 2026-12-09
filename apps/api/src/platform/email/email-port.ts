/** Outbound email port (ADR-013). Adapters: SMTP (Mailpit locally, provider in prod), in-memory for tests. */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string | undefined;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
