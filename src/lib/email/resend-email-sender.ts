import type { EmailMessage, IEmailSender } from './email-sender.ts';

/** Resend's "send email" endpoint (https://resend.com/docs/api-reference/emails/send-email). */
export const RESEND_EMAILS_URL = 'https://api.resend.com/emails';

/** How long to wait for Resend before giving up, so a slow API never holds a request open. */
const DEFAULT_TIMEOUT_MS = 5000;

/** The longest stretch of an error response worth keeping in a log line. */
const ERROR_BODY_MAX = 500;

export interface ResendEmailSenderConfig {
  apiKey: string;
  /** The fetch to call Resend with. Defaults to the global fetch */
  fetch?: typeof fetch;
  /** Defaults to 5 seconds */
  timeoutMs?: number;
}

/** Sends email through Resend's REST API. */
class ResendEmailSender implements IEmailSender {
  private readonly apiKey: string;
  private readonly fetch: typeof fetch;
  private readonly timeoutMs: number;

  constructor(config: ResendEmailSenderConfig) {
    this.apiKey = config.apiKey;
    this.fetch = config.fetch ?? globalThis.fetch.bind(globalThis);
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async send(message: EmailMessage): Promise<void> {
    const headers = new Headers({
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
    });
    if (message.idempotencyKey !== undefined) headers.set('Idempotency-Key', message.idempotencyKey);

    const response = await this.fetch(RESEND_EMAILS_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.replyTo === undefined ? {} : { reply_to: [message.replyTo] }),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      const body = (await response.text()).slice(0, ERROR_BODY_MAX);
      throw new Error(`Resend rejected the email (${response.status}): ${body}`);
    }
  }
}

export function createResendEmailSender(config: ResendEmailSenderConfig): IEmailSender {
  return new ResendEmailSender(config);
}
