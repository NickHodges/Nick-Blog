import { defineRespectifyRuntime } from '@respectify/astro/runtime';
import { createSqliteCommentStore } from '@respectify/astro/sqlite';
import { withCommentNotifications } from './lib/comments/comment-notifications';
import { blogDatabase } from './lib/database/database';

/** The public URL of a post. */
const getPostUrl = (slug: string, site: string): string => `${site.replace(/\/$/, '')}/posts/${slug}/`;

export default defineRespectifyRuntime({
  // Every stored comment is emailed to the owner (see src/lib/comments/)
  store: withCommentNotifications(createSqliteCommentStore(blogDatabase), (slug) => getPostUrl(slug, import.meta.env.SITE)),
  getPostUrl,
});
