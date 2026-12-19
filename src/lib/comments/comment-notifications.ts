import { COMMENT_NOTIFICATION_FROM, COMMENT_NOTIFICATION_TO, RESEND_API_KEY } from 'astro:env/server';
import type { ICommentStore } from '@respectify/astro/runtime';
import { createResendEmailSender } from '../email/resend-email-sender';
import { logger } from '../logger';
import { createEmailCommentNotifier } from './comment-notifier';
import { createNotifyingCommentStore } from './notifying-comment-store';

/**
 * Wrap `store` so the owner is emailed every comment it stores. Without the three
 * notification settings (see CLOUDFLARE_SETUP.md) the store is returned as it is, and
 * comments work without email.
 */
export function withCommentNotifications(store: ICommentStore, getPostUrl: (slug: string) => string): ICommentStore {
  if (!RESEND_API_KEY || !COMMENT_NOTIFICATION_FROM || !COMMENT_NOTIFICATION_TO) {
    logger.error('[comments] New-comment emails are off: set RESEND_API_KEY, COMMENT_NOTIFICATION_FROM and COMMENT_NOTIFICATION_TO');
    return store;
  }

  const notifier = createEmailCommentNotifier({
    sender: createResendEmailSender({ apiKey: RESEND_API_KEY }),
    from: COMMENT_NOTIFICATION_FROM,
    to: COMMENT_NOTIFICATION_TO,
    getPostUrl,
  });
  return createNotifyingCommentStore(store, notifier, logger);
}
