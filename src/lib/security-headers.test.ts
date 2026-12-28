import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applySecurityHeaders, SECURITY_HEADERS } from './security-headers.ts';

/**
 * A response whose headers cannot be changed, like one read back from the Cache API or returned
 * by `fetch()`. `Response.redirect()` produces the same kind in Node.
 */
function immutableResponse(): Response {
  return Response.redirect('https://www.example.com/target', 302);
}

describe('applySecurityHeaders', () => {
  it('sets every security header on an ordinary response', () => {
    const response = applySecurityHeaders(new Response('ok'));
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      assert.equal(response.headers.get(name), value);
    }
  });

  it('leaves a header the response already has', () => {
    const response = applySecurityHeaders(new Response('ok', { headers: { 'X-Frame-Options': 'DENY' } }));
    assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
  });

  it('sets every security header on a response whose headers are immutable', () => {
    const response = applySecurityHeaders(immutableResponse());
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      assert.equal(response.headers.get(name), value);
    }
  });

  it('keeps the status, headers and body of a response whose headers are immutable', async () => {
    const response = applySecurityHeaders(immutableResponse());
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), 'https://www.example.com/target');
    assert.equal(await response.text(), '');
  });
});
