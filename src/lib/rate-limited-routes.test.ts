import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findRateLimitedRoute } from './rate-limited-routes.ts';

describe('findRateLimitedRoute', () => {
  it('limits the login action', () => {
    assert.deepEqual(findRateLimitedRoute('/_actions/auth.login'), { route: '/_actions/auth.login', limiter: 'loginLimiter' });
  });

  it('limits the comment submit action', () => {
    assert.deepEqual(findRateLimitedRoute('/_actions/comments.submit'), { route: '/_actions/comments.submit', limiter: 'commentLimiter' });
  });

  it('limits the login action when the path ends in a slash, as the Astro action client sends it', () => {
    assert.deepEqual(findRateLimitedRoute('/_actions/auth.login/'), { route: '/_actions/auth.login', limiter: 'loginLimiter' });
  });

  it('limits the comment submit action when the path ends in a slash', () => {
    assert.deepEqual(findRateLimitedRoute('/_actions/comments.submit/'), { route: '/_actions/comments.submit', limiter: 'commentLimiter' });
  });

  it('counts repeated trailing slashes as the same route', () => {
    assert.deepEqual(findRateLimitedRoute('/_actions/auth.login//'), { route: '/_actions/auth.login', limiter: 'loginLimiter' });
  });

  it('does not limit other routes', () => {
    assert.equal(findRateLimitedRoute('/_actions/auth.logout'), undefined);
    assert.equal(findRateLimitedRoute('/login'), undefined);
    assert.equal(findRateLimitedRoute('/'), undefined);
  });
});
