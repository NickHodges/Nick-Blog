/** The frontmatter fields that decide whether readers can see a blog entry. */
export interface PublishStatus {
  draft?: boolean | undefined;
  publishDate: Date;
}

/**
 * True when an entry should be visible to readers: it is not a draft and its
 * publishDate has arrived. A date-only publishDate such as `2027-01-01` parses
 * as midnight UTC, so the post becomes eligible at the start of that day, UTC.
 *
 * Kept free of Astro imports so Node unit tests can exercise it directly.
 */
export function isPublished(data: PublishStatus, now: Date = new Date()): boolean {
  return data.draft !== true && data.publishDate.valueOf() <= now.valueOf();
}
