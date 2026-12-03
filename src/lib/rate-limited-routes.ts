/** The rate limiters exported by src/lib/rate-limit.ts */
export type LimiterName = 'loginLimiter' | 'commentLimiter';

/** A rate-limited route and the limiter that guards it. */
export interface RateLimitedRoute {
  /** The route's canonical path, used in the rate-limit key */
  route: string;
  limiter: LimiterName;
}

const RATE_LIMITED_ROUTES: Readonly<Record<string, LimiterName>> = {
  '/_actions/auth.login': 'loginLimiter',
  '/_actions/comments.submit': 'commentLimiter',
};

/** `pathname` without its trailing slashes. */
function stripTrailingSlashes(pathname: string): string {
  let end = pathname.length;
  while (end > 0 && pathname[end - 1] === '/') {
    end -= 1;
  }
  return pathname.slice(0, end);
}

/**
 * The rate-limited route that a request to `pathname` hits, if any.
 * Trailing slashes are ignored: the Astro action client posts to `/_actions/<name>/`.
 */
export function findRateLimitedRoute(pathname: string): RateLimitedRoute | undefined {
  const route = stripTrailingSlashes(pathname);
  const limiter = RATE_LIMITED_ROUTES[route];
  return limiter ? { route, limiter } : undefined;
}
