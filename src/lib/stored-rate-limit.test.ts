import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createStoredRateLimiter, type IRateLimitStore } from './stored-rate-limit.ts';
import type { ILogger } from './logger.ts';

/** An in-memory stand-in for the database table. */
class FakeRateLimitStore implements IRateLimitStore {
  readonly hits: { key: string; timestamp: number }[] = [];

  private inWindow(key: string, windowStart: number): number[] {
    return this.hits.filter((hit) => hit.key === key && hit.timestamp > windowStart).map((hit) => hit.timestamp);
  }

  tryAddHit(key: string, now: number, windowStart: number, maxHits: number): Promise<boolean> {
    if (this.inWindow(key, windowStart).length >= maxHits) return Promise.resolve(false);
    this.hits.push({ key, timestamp: now });
    return Promise.resolve(true);
  }

  oldestHit(key: string, windowStart: number): Promise<number | undefined> {
    const timestamps = this.inWindow(key, windowStart);
    return Promise.resolve(timestamps.length > 0 ? Math.min(...timestamps) : undefined);
  }
}

class FailingRateLimitStore implements IRateLimitStore {
  tryAddHit(): Promise<boolean> {
    return Promise.reject(new Error('database unavailable'));
  }

  oldestHit(): Promise<number | undefined> {
    return Promise.reject(new Error('database unavailable'));
  }
}

class RecordingLogger implements ILogger {
  readonly errors: string[] = [];
  readonly warnings: string[] = [];

  debug(): void {}
  info(): void {}

  warn(message: string): void {
    this.warnings.push(message);
  }

  error(message: string): void {
    this.errors.push(message);
  }
}

const config = { windowMs: 60_000, maxRequests: 2 };

describe('createStoredRateLimiter', () => {
  it('allows requests under the limit', async () => {
    const limiter = createStoredRateLimiter({ ...config, store: new FakeRateLimitStore(), logger: new RecordingLogger() });

    assert.deepEqual(await limiter.check('a'), { allowed: true, retryAfterMs: 0 });
    assert.deepEqual(await limiter.check('a'), { allowed: true, retryAfterMs: 0 });
  });

  it('blocks once the limit is reached and does not record the blocked request', async () => {
    const store = new FakeRateLimitStore();
    const limiter = createStoredRateLimiter({ ...config, store, logger: new RecordingLogger() });

    await limiter.check('b');
    await limiter.check('b');
    const blocked = await limiter.check('b');

    assert.equal(blocked.allowed, false);
    assert.equal(store.hits.length, 2);
  });

  it('tells a blocked caller to retry when the oldest request leaves the window', async () => {
    let now = 1_000_000;
    const limiter = createStoredRateLimiter({ ...config, store: new FakeRateLimitStore(), logger: new RecordingLogger(), now: () => now });

    await limiter.check('c');
    now += 10_000;
    await limiter.check('c');
    now += 5_000;

    assert.deepEqual(await limiter.check('c'), { allowed: false, retryAfterMs: 45_000 });
  });

  it('allows requests again once the window has passed', async () => {
    let now = 1_000_000;
    const limiter = createStoredRateLimiter({ ...config, store: new FakeRateLimitStore(), logger: new RecordingLogger(), now: () => now });

    await limiter.check('d');
    await limiter.check('d');
    now += 60_001;

    assert.equal((await limiter.check('d')).allowed, true);
  });

  it('tracks keys independently', async () => {
    const limiter = createStoredRateLimiter({ windowMs: 60_000, maxRequests: 1, store: new FakeRateLimitStore(), logger: new RecordingLogger() });

    assert.equal((await limiter.check('one')).allowed, true);
    assert.equal((await limiter.check('one')).allowed, false);
    assert.equal((await limiter.check('two')).allowed, true);
  });

  it('still enforces the limit, in memory, when the store fails', async () => {
    const logger = new RecordingLogger();
    const limiter = createStoredRateLimiter({ ...config, store: new FailingRateLimitStore(), logger });

    assert.equal((await limiter.check('e')).allowed, true);
    assert.equal((await limiter.check('e')).allowed, true);
    assert.equal((await limiter.check('e')).allowed, false);
    assert.equal(logger.errors.length, 3);
  });
});
