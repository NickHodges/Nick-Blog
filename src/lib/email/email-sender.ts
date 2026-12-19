/** A plain-text email. */
export interface EmailMessage {
  /** The sender, as `Name <address>` or a bare address */
  from: string;
  to: string;
  subject: string;
  text: string;
  /** Where a reply goes, when not to `from` */
  replyTo?: string;
  /** Sending again with the same key within a day sends nothing more */
  idempotencyKey?: string;
}

/** Sends email. */
export interface IEmailSender {
  /**
   * Send one email.
   * @throws Error when the email was not accepted for delivery
   */
  send(message: EmailMessage): Promise<void>;
}
