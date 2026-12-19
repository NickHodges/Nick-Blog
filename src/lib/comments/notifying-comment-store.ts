import type { CommentRecord, ICommentStore, NewComment, PublicComment } from '@respectify/astro/runtime';
import type { ILogger } from '../logger.ts';
import type { ICommentNotifier } from './comment-notifier.ts';

/**
 * A comment store that tells the owner about every comment it stores. A notification that
 * fails is logged and nothing more: the comment is already stored, and the commenter is
 * never told.
 */
class NotifyingCommentStore implements ICommentStore {
  private readonly store: ICommentStore;
  private readonly notifier: ICommentNotifier;
  private readonly logger: ILogger;

  constructor(store: ICommentStore, notifier: ICommentNotifier, logger: ILogger) {
    this.store = store;
    this.notifier = notifier;
    this.logger = logger;
  }

  findById(id: number): Promise<CommentRecord | undefined> {
    return this.store.findById(id);
  }

  listApproved(postSlug: string): Promise<PublicComment[]> {
    return this.store.listApproved(postSlug);
  }

  async create(input: NewComment): Promise<CommentRecord> {
    const comment = await this.store.create(input);
    try {
      await this.notifier.notify(comment);
    } catch (error) {
      this.logger.error('[comments] Could not send the new-comment notification', { commentId: comment.id, error });
    }
    return comment;
  }

  delete(id: number): Promise<boolean> {
    return this.store.delete(id);
  }
}

export function createNotifyingCommentStore(store: ICommentStore, notifier: ICommentNotifier, logger: ILogger): ICommentStore {
  return new NotifyingCommentStore(store, notifier, logger);
}
