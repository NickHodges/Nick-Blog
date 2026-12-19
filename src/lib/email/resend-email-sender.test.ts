import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createResendEmailSender, RESEND_EMAILS_URL } from './resend-email-sender.ts';

interface RecordedRequest {
  url: string;
  init: RequestInit | undefined;
}

/** A fetch that records each request and answers with `response`. */
function fakeFetch(response: Response): { fetch: typeof fetch; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];
  const fetchFake: typeof fetch = (input, init) => {
    requests.push({ url: String(input), init });
    return Promise.resolve(response);
  };
  return { fetch: fetchFake, requests };
}

/** The one request that was made. */
function onlyRequest(requests: RecordedRequest[]): RecordedRequest {
  const [request] = requests;
  assert.ok(request);
  assert.equal(requests.length, 1);
  return request;
}

const message = {
  from: 'Blog <comments@example.com>',
  to: 'owner@example.com',
  subject: 'New comment',
  text: 'Hello',
};

describe('createResendEmailSender', () => {
  it('posts the email to Resend with the API key', async () => {
    const { fetch, requests } = fakeFetch(Response.json({ id: 'abc' }));
    const sender = createResendEmailSender({ apiKey: 're_test', fetch });

    await sender.send({ ...message, replyTo: 'reader@example.com', idempotencyKey: 'comment-notification/7' });

    const request = onlyRequest(requests);
    assert.equal(request.url, RESEND_EMAILS_URL);
    assert.equal(request.init?.method, 'POST');

    const headers = new Headers(request.init?.headers);
    assert.equal(headers.get('Authorization'), 'Bearer re_test');
    assert.equal(headers.get('Content-Type'), 'application/json');
    assert.equal(headers.get('Idempotency-Key'), 'comment-notification/7');

    assert.deepEqual(JSON.parse(String(request.init?.body)), {
      from: 'Blog <comments@example.com>',
      to: ['owner@example.com'],
      subject: 'New comment',
      text: 'Hello',
      reply_to: ['reader@example.com'],
    });
  });

  it('leaves out the reply address and idempotency key when there are none', async () => {
    const { fetch, requests } = fakeFetch(Response.json({ id: 'abc' }));
    const sender = createResendEmailSender({ apiKey: 're_test', fetch });

    await sender.send(message);

    const request = onlyRequest(requests);
    assert.equal(new Headers(request.init?.headers).has('Idempotency-Key'), false);
    assert.equal('reply_to' in JSON.parse(String(request.init?.body)), false);
  });

  it('throws with the status and response body when Resend rejects the email', async () => {
    const { fetch } = fakeFetch(Response.json({ message: 'The domain is not verified' }, { status: 403 }));
    const sender = createResendEmailSender({ apiKey: 're_test', fetch });

    await assert.rejects(sender.send(message), /Resend rejected the email \(403\).*The domain is not verified/);
  });

  it('never puts the API key in the error', async () => {
    const { fetch } = fakeFetch(new Response('nope', { status: 401 }));
    const sender = createResendEmailSender({ apiKey: 're_secret_key', fetch });

    await assert.rejects(sender.send(message), (error: Error) => !error.message.includes('re_secret_key'));
  });
});
