import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CommentRecord, ICommentStore, NewComment, PublicComment } from '@respectify/astro/runtime';
import type { ILogger } from '../logger.ts';
import type { ICommentNotifier } from './comment-notifier.ts';
import { createNotifyingCommentStore } from './notifying-comment-store.ts';

/** An in-memory comment store. */
class FakeCommentStore implements ICommentStore {
  readonly comments: CommentRecord[] = [];

  findById(id: number): Promise<CommentRecord | undefined> {
    return Promise.resolve(this.comments.find((comment) => comment.id === id));
  }

  listApproved(postSlug: string): Promise<PublicComment[]> {
    return Promise.resolve(this.comments.filter((comment) => comment.postSlug === postSlug && comment.approved));
  }

  create(input: NewComment): Promise<CommentRecord> {
    const comment: CommentRecord = {
      id: this.comments.length + 1,
      postSlug: input.postSlug,
      author: input.author,
      email: input.email ?? null,
      content: input.content,
      createdAt: new Date('2026-12-19T12:00:00Z'),
      approved: input.approved,
      parentId: input.parentId ?? null,
    };
    this.comments.push(comment);
    return Promise.resolve(comment);
  }

  delete(id: number): Promise<boolean> {
    const index = this.comments.findIndex((comment) => comment.id === id);
    if (index === -1) return Promise.resolve(false);
    this.comments.splice(index, 1);
    return Promise.resolve(true);
  }
}

class FailingCommentStore extends FakeCommentStore {
  override create(): Promise<CommentRecord> {
    return Promise.reject(new Error('database unavailable'));
  }
}

class RecordingNotifier implements ICommentNotifier {
  readonly notified: CommentRecord[] = [];

  notify(comment: CommentRecord): Promise<void> {
    this.notified.push(comment);
    return Promise.resolve();
  }
}

class FailingNotifier implements ICommentNotifier {
  notify(): Promise<void> {
    return Promise.reject(new Error('email unavailable'));
  }
}

class RecordingLogger implements ILogger {
  readonly errors: string[] = [];

  debug(): void {}
  info(): void {}
  warn(): void {}

  error(message: string): void {
    this.errors.push(message);
  }
}

const newComment: NewComment = { postSlug: 'a-post', author: 'Reader', content: 'Hello', approved: true };

describe('createNotifyingCommentStore', () => {
  it('notifies the owner of a stored comment, as it was stored', async () => {
    const notifier = new RecordingNotifier();
    const store = createNotifyingCommentStore(new FakeCommentStore(), notifier, new RecordingLogger());

    const stored = await store.create(newComment);

    assert.deepEqual(notifier.notified, [stored]);
  });

  it('notifies of a comment held for review too', async () => {
    const notifier = new RecordingNotifier();
    const store = createNotifyingCommentStore(new FakeCommentStore(), notifier, new RecordingLogger());

    await store.create({ ...newComment, approved: false });

    assert.deepEqual(
      notifier.notified.map((comment) => comment.approved),
      [false],
    );
  });

  it('still stores and returns the comment when the notification fails, and logs it', async () => {
    const inner = new FakeCommentStore();
    const logger = new RecordingLogger();
    const store = createNotifyingCommentStore(inner, new FailingNotifier(), logger);

    const stored = await store.create(newComment);

    assert.deepEqual(inner.comments, [stored]);
    assert.equal(logger.errors.length, 1);
  });

  it('does not notify when the comment could not be stored', async () => {
    const notifier = new RecordingNotifier();
    const store = createNotifyingCommentStore(new FailingCommentStore(), notifier, new RecordingLogger());

    await assert.rejects(store.create(newComment), /database unavailable/);
    assert.equal(notifier.notified.length, 0);
  });

  it('passes reads and deletes through to the wrapped store', async () => {
    const inner = new FakeCommentStore();
    const store = createNotifyingCommentStore(inner, new RecordingNotifier(), new RecordingLogger());
    const stored = await store.create(newComment);

    assert.deepEqual(await store.findById(stored.id), stored);
    assert.equal((await store.listApproved('a-post')).length, 1);
    assert.equal(await store.delete(stored.id), true);
    assert.equal(inner.comments.length, 0);
  });
});
