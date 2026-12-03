import { defineMiddleware } from 'astro:middleware';
import type { IRateLimiter } from '../lib/rate-limit';
import { findRateLimitedRoute, type LimiterName } from '../lib/rate-limited-routes';
import { applySecurityHeaders } from '../lib/security-headers';

/**
 * Imported on demand: the limiters use the D1 binding, which exists only in the Workers runtime,
 * and this middleware also runs in Node while pages are prerendered.
 */
async function loadLimiter(name: LimiterName): Promise<IRateLimiter> {
  const limiters = await import('../lib/rate-limit');
  return limiters[name];
}

/** Prefer platform-provided clientAddress; X-Forwarded-For is spoofable. */
function getClientIp(clientAddress: string | undefined): string {
  return clientAddress?.trim() || 'unknown';
}

export const onRequest = defineMiddleware(async (context, next) => {
  const rateLimited = findRateLimitedRoute(context.url.pathname);

  if (rateLimited && context.request.method === 'POST') {
    const limiter = await loadLimiter(rateLimited.limiter);
    const ip = getClientIp(context.clientAddress);
    const key = `${ip}:${rateLimited.route}`;
    const result = await limiter.check(key);

    if (!result.allowed) {
      const retryAfterSeconds = Math.ceil(result.retryAfterMs / 1000);
      return applySecurityHeaders(
        new Response(JSON.stringify({ error: 'Too many requests. Please try again later.' }), {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(retryAfterSeconds),
          },
        }),
      );
    }
  }

  if (context.isPrerendered) {
    context.locals.user = null;
    context.locals.isAuthenticated = false;
    return next();
  }

  const user = await context.session?.get('user');
  context.locals.user = user ?? null;
  context.locals.isAuthenticated = user != null;
  return applySecurityHeaders(await next());
});
