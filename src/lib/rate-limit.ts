import { blogDatabase } from './database/database';
import { createDatabaseRateLimitStore } from './database/rate-limit-store';
import { logger } from './logger';
import { createMemoryRateLimiter, type IRateLimiter, type RateLimitResult } from './memory-rate-limit';
import { createStoredRateLimiter } from './stored-rate-limit';

export type { IRateLimiter, RateLimitResult };
export { createMemoryRateLimiter };

const store = createDatabaseRateLimitStore(blogDatabase);

export const loginLimiter: IRateLimiter = createStoredRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  store,
  logger,
});

export const commentLimiter: IRateLimiter = createStoredRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 10,
  store,
  logger,
});
