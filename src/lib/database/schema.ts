import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * The blog's D1 tables, for Drizzle and drizzle-kit (`npm run db:generate` writes ./migrations).
 * `Comment` is the table Astro DB first created, so existing comments import unchanged.
 */
export { respectifyComments } from '@respectify/astro/sqlite';

/** One row per request counted by a rate limiter (see src/lib/rate-limit.ts). */
export const rateLimitHits = sqliteTable(
  'RateLimitHit',
  {
    id: integer('id').primaryKey(),
    /** The limiter's prefix, the client address and the route */
    key: text('key').notNull(),
    /** When the request arrived, in milliseconds since the epoch */
    timestamp: integer('timestamp').notNull(),
  },
  (columns) => [index('RateLimitHit_key_timestamp_idx').on(columns.key, columns.timestamp)],
);
