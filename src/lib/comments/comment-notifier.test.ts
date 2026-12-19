import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CommentRecord } from '@respectify/astro/runtime';
import type { EmailMessage, IEmailSender } from '../email/email-sender.ts';
import { createEmailCommentNotifier } from './comment-notifier.ts';

class RecordingEmailSender implements IEmailSender {
  readonly sent: EmailMessage[] = [];

  send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }
}

const comment: CommentRecord = {
  id: 7,
  postSlug: 'sportcategories',
  author: 'Reader',
  email: 'reader@example.com',
  content: 'First line\nSecond line',
  createdAt: new Date('2026-12-19T12:00:00Z'),
  approved: true,
  parentId: null,
};

/** Notify about `record` and return the one email that was sent. */
async function emailFor(record: CommentRecord): Promise<EmailMessage> {
  const sender = new RecordingEmailSender();
  const notifier = createEmailCommentNotifier({
    sender,
    from: 'Blog <comments@example.com>',
    to: 'owner@example.com',
    getPostUrl: (slug) => `https://www.example.com/posts/${slug}/`,
  });
  await notifier.notify(record);
  const [email] = sender.sent;
  assert.ok(email);
  assert.equal(sender.sent.length, 1);
  return email;
}

describe('createEmailCommentNotifier', () => {
  it('emails the owner the comment, its author and the post link', async () => {
    const email = await emailFor(comment);

    assert.equal(email.from, 'Blog <comments@example.com>');
    assert.equal(email.to, 'owner@example.com');
    assert.equal(email.subject, 'New comment from Reader on sportcategories');
    assert.match(email.text, /Post: https:\/\/www\.example\.com\/posts\/sportcategories\//);
    assert.match(email.text, /Author: Reader/);
    assert.match(email.text, /Email: reader@example\.com/);
    assert.match(email.text, /Status: Published/);
    assert.ok(email.text.endsWith('First line\nSecond line'));
  });

  it('replies go to the commenter when they gave an address', async () => {
    assert.equal((await emailFor(comment)).replyTo, 'reader@example.com');
  });

  it('has no reply address when the commenter gave none', async () => {
    const email = await emailFor({ ...comment, email: null });

    assert.equal(email.replyTo, undefined);
    assert.match(email.text, /Email: \(not given\)/);
  });

  it('says so when the comment is held for review', async () => {
    const email = await emailFor({ ...comment, approved: false });

    assert.equal(email.subject, 'Comment held for review from Reader on sportcategories');
    assert.match(email.text, /Status: Held for your review \(not published\)/);
  });

  it('names the parent comment of a reply', async () => {
    assert.match((await emailFor({ ...comment, parentId: 3 })).text, /In reply to: comment #3/);
  });

  it('keeps line breaks in the author name out of the subject', async () => {
    const email = await emailFor({ ...comment, author: 'Reader\r\nBcc: someone@example.com' });

    assert.equal(email.subject, 'New comment from Reader Bcc: someone@example.com on sportcategories');
  });

  it('uses one idempotency key per comment', async () => {
    assert.equal((await emailFor(comment)).idempotencyKey, 'comment-notification/7');
  });
});
