import { and, eq, gt, lte, min, sql } from 'drizzle-orm';
import type { IRateLimitStore } from '../stored-rate-limit';
import type { BlogDatabase } from './database';
import { rateLimitHits } from './schema';

/** Rate-limit hits in the `RateLimitHit` table of the blog's D1 database. */
class DatabaseRateLimitStore implements IRateLimitStore {
  private readonly database: BlogDatabase;

  constructor(database: BlogDatabase) {
    this.database = database;
  }

  async tryAddHit(key: string, now: number, windowStart: number, maxHits: number): Promise<boolean> {
    const hits = rateLimitHits;
    // Hits that have left the window are never counted again
    await this.database.delete(hits).where(and(eq(hits.key, key), lte(hits.timestamp, windowStart)));
    // One statement, so the count and the insert can't be separated by a parallel request
    const inserted = await this.database.run(sql`
      INSERT INTO ${hits} (${sql.identifier(hits.key.name)}, ${sql.identifier(hits.timestamp.name)})
      SELECT ${key}, ${now}
      WHERE (SELECT COUNT(*) FROM ${hits} WHERE ${hits.key} = ${key} AND ${hits.timestamp} > ${windowStart}) < ${maxHits}
    `);
    return inserted.meta.changes > 0;
  }

  async oldestHit(key: string, windowStart: number): Promise<number | undefined> {
    const [row] = await this.database
      .select({ oldest: min(rateLimitHits.timestamp) })
      .from(rateLimitHits)
      .where(and(eq(rateLimitHits.key, key), gt(rateLimitHits.timestamp, windowStart)));
    return row?.oldest ?? undefined;
  }
}

export function createDatabaseRateLimitStore(database: BlogDatabase): IRateLimitStore {
  return new DatabaseRateLimitStore(database);
}
