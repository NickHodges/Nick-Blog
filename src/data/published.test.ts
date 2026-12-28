import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isPublished } from './published.ts';

describe('isPublished', () => {
  const now = new Date('2026-12-28T12:00:00Z');

  it('shows a non-draft post with a past publishDate', () => {
    assert.equal(isPublished({ draft: false, publishDate: new Date('2024-07-15') }, now), true);
  });

  it('hides a draft even when its publishDate is past', () => {
    assert.equal(isPublished({ draft: true, publishDate: new Date('2024-07-15') }, now), false);
  });

  it('hides a pre-published post until its publishDate arrives', () => {
    assert.equal(isPublished({ draft: false, publishDate: new Date('2027-01-01') }, now), false);
  });

  it('shows a post dated today (date-only frontmatter parses as midnight UTC)', () => {
    assert.equal(isPublished({ draft: false, publishDate: new Date('2026-12-28') }, now), true);
  });

  it('shows a post whose publishDate is exactly now', () => {
    assert.equal(isPublished({ draft: false, publishDate: now }, now), true);
  });

  it('treats a missing draft flag as not a draft', () => {
    assert.equal(isPublished({ publishDate: new Date('2024-07-15') }, now), true);
  });
});
