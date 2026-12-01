import { defineRespectifyRuntime } from '@respectify/astro/runtime';
import { createSqliteCommentStore } from '@respectify/astro/sqlite';
import { blogDatabase } from './lib/database/database';

export default defineRespectifyRuntime({
  store: createSqliteCommentStore(blogDatabase),
  getPostUrl: (slug, site) => `${site.replace(/\/$/, '')}/posts/${slug}/`,
});
