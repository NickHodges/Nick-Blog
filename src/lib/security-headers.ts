/**
 * Security headers for responses the Worker generates (login, actions, API routes).
 * Static assets and prerendered pages get the same set from public/_headers: keep the two in step.
 */
export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

/** Set the security headers on `headers`, leaving any already there. */
function setMissingSecurityHeaders(headers: Headers): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
}

/**
 * Set the security headers on `response`, leaving any it already has.
 * Returns the same response when its headers can be changed, and otherwise a copy of it (same
 * body, status and status text) that carries them.
 */
export function applySecurityHeaders(response: Response): Response {
  try {
    setMissingSecurityHeaders(response.headers);
    return response;
  } catch (error) {
    // Headers of a response from the Cache API, `fetch()` or `Response.redirect()` are immutable:
    // `set` throws a TypeError before changing anything. Nothing else here throws one, and
    // anything that is not a TypeError is not ours to handle.
    if (!(error instanceof TypeError)) throw error;
  }

  // A 101 cannot be rebuilt (the constructor rejects the status), so it goes back as it came.
  if (response.status === 101) return response;

  const headers = new Headers(response.headers);
  setMissingSecurityHeaders(headers);
  // `response.body` is null for the null-body statuses (204, 205, 304), which is what they need.
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
