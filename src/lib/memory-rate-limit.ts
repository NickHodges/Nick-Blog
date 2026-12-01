export interface MemoryRateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterMs: number;
}

export interface IRateLimiter {
  check(key: string): Promise<RateLimitResult>;
}

/** How often expired keys are swept out of memory */
const CLEANUP_INTERVAL_MS = 60_000;

/** Sliding-window rate limiter kept entirely in process memory. */
export class SlidingWindowRateLimiter implements IRateLimiter {
  private readonly requests = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private lastCleanup = 0;

  constructor(config: MemoryRateLimitConfig) {
    this.windowMs = config.windowMs;
    this.maxRequests = config.maxRequests;
  }

  check(key: string): Promise<RateLimitResult> {
    const now = Date.now();
    const windowStart = now - this.windowMs;

    // Swept here, not on a timer: Cloudflare Workers allow no timers outside a request
    if (now - this.lastCleanup >= CLEANUP_INTERVAL_MS) {
      this.lastCleanup = now;
      this.cleanup(now);
    }

    const timestamps = this.requests.get(key) ?? [];
    const valid = timestamps.filter((t) => t > windowStart);

    if (valid.length >= this.maxRequests) {
      const oldestInWindow = valid[0]!;
      const retryAfterMs = oldestInWindow + this.windowMs - now;
      return Promise.resolve({ allowed: false, retryAfterMs: Math.max(retryAfterMs, 1000) });
    }

    valid.push(now);
    this.requests.set(key, valid);
    return Promise.resolve({ allowed: true, retryAfterMs: 0 });
  }

  private cleanup(now: number): void {
    const windowStart = now - this.windowMs;

    for (const [key, timestamps] of this.requests) {
      const valid = timestamps.filter((t) => t > windowStart);
      if (valid.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, valid);
      }
    }
  }
}

export function createMemoryRateLimiter(config: MemoryRateLimitConfig): IRateLimiter {
  return new SlidingWindowRateLimiter(config);
}
