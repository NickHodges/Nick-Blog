import type { ILogger } from './logger.ts';
import { SlidingWindowRateLimiter, type IRateLimiter, type RateLimitResult } from './memory-rate-limit.ts';

/** Where a rate limiter keeps its hits, shared by every instance of the server. */
export interface IRateLimitStore {
  /**
   * Record a hit for `key` at `now`, unless `maxHits` hits newer than `windowStart` are already
   * recorded. The check and the insert must be one atomic step, so parallel requests can't all
   * slip under the limit.
   * @returns whether the hit was recorded
   */
  tryAddHit(key: string, now: number, windowStart: number, maxHits: number): Promise<boolean>;
  /** The timestamp of the oldest hit for `key` newer than `windowStart`, if there is one. */
  oldestHit(key: string, windowStart: number): Promise<number | undefined>;
}

export interface StoredRateLimitConfig {
  windowMs: number;
  maxRequests: number;
  store: IRateLimitStore;
  logger: ILogger;
  /** The clock, in milliseconds since the epoch. Defaults to Date.now */
  now?: () => number;
}

/** Sliding-window rate limiter over a shared store, with an in-memory limiter if the store fails. */
class StoredSlidingWindowRateLimiter implements IRateLimiter {
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly store: IRateLimitStore;
  private readonly logger: ILogger;
  private readonly now: () => number;
  private readonly fallback: IRateLimiter;

  constructor(config: StoredRateLimitConfig) {
    this.windowMs = config.windowMs;
    this.maxRequests = config.maxRequests;
    this.store = config.store;
    this.logger = config.logger;
    this.now = config.now ?? Date.now;
    this.fallback = new SlidingWindowRateLimiter({ windowMs: config.windowMs, maxRequests: config.maxRequests });
  }

  async check(key: string): Promise<RateLimitResult> {
    const now = this.now();
    const windowStart = now - this.windowMs;

    try {
      if (await this.store.tryAddHit(key, now, windowStart, this.maxRequests)) {
        return { allowed: true, retryAfterMs: 0 };
      }

      const oldest = (await this.store.oldestHit(key, windowStart)) ?? now;
      this.logger.warn(`[rate-limit] Blocked request for key: ${key}`);
      return { allowed: false, retryAfterMs: Math.max(oldest + this.windowMs - now, 1000) };
    } catch (error) {
      this.logger.error('[rate-limit] Store error, falling back to in-memory limiter', { error });
      return this.fallback.check(key);
    }
  }
}

export function createStoredRateLimiter(config: StoredRateLimitConfig): IRateLimiter {
  return new StoredSlidingWindowRateLimiter(config);
}
