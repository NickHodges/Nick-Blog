import type { CommentRecord } from '@respectify/astro/runtime';
import type { IEmailSender } from '../email/email-sender.ts';

/** Tells the site owner about a comment that was just stored. */
export interface ICommentNotifier {
  /**
   * Tell the owner about `comment`.
   * @throws Error when the owner could not be told
   */
  notify(comment: CommentRecord): Promise<void>;
}

export interface EmailCommentNotifierConfig {
  sender: IEmailSender;
  /** The address the notification comes from, on a domain the sender may send for */
  from: string;
  /** The owner's address */
  to: string;
  /** The public URL of the post with this slug */
  getPostUrl: (slug: string) => string;
}

/** The longest author name shown in a subject line. */
const SUBJECT_AUTHOR_MAX = 80;

/** A single line of text: control characters (line breaks among them) become spaces. */
function singleLine(value: string): string {
  return value
    .replace(/\p{Cc}+/gu, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Emails the owner each stored comment, as plain text. */
class EmailCommentNotifier implements ICommentNotifier {
  private readonly config: EmailCommentNotifierConfig;

  constructor(config: EmailCommentNotifierConfig) {
    this.config = config;
  }

  async notify(comment: CommentRecord): Promise<void> {
    const author = singleLine(comment.author);
    const status = comment.approved ? 'Published' : 'Held for your review (not published)';
    const subjectPrefix = comment.approved ? 'New comment' : 'Comment held for review';

    const details = [`Post: ${this.config.getPostUrl(comment.postSlug)}`, `Author: ${author}`, `Email: ${comment.email === null ? '(not given)' : singleLine(comment.email)}`, `Status: ${status}`];
    if (comment.parentId !== null) details.push(`In reply to: comment #${comment.parentId}`);
    details.push(`Comment id: ${comment.id}`);

    await this.config.sender.send({
      from: this.config.from,
      to: this.config.to,
      subject: `${subjectPrefix} from ${author.slice(0, SUBJECT_AUTHOR_MAX)} on ${singleLine(comment.postSlug)}`,
      text: `${details.join('\n')}\n\n${comment.content}`,
      ...(comment.email === null ? {} : { replyTo: singleLine(comment.email) }),
      idempotencyKey: `comment-notification/${comment.id}`,
    });
  }
}

export function createEmailCommentNotifier(config: EmailCommentNotifierConfig): ICommentNotifier {
  return new EmailCommentNotifier(config);
}
