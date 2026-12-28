import { collection, config, fields } from '@keystatic/core';

/**
 * Keystatic: a local-only editor for the blog's posts, mounted at /keystatic by `npm run dev`.
 * It is loaded in development only (astro.config.ts) and writes straight to src/content.
 *
 * The schemas mirror src/content.config.ts, plus the legacy front matter keys that posts carry
 * but the site ignores (`featured`, `order`): Keystatic refuses a file with a key it does not know.
 */

interface PostLimits {
  /** Longest title the content collection accepts. */
  titleMax: number;
  /** Longest description the content collection accepts. */
  descriptionMax: number;
}

const DESCRIPTION_MIN = 20;

const MONTH_FOLDERS: readonly string[] = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** `Some Title!` becomes `some-title`. */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** New posts go in `<year>/<month>/<name>.md`, as the recent ones do. */
function datedSlug(name: string): string {
  const today = new Date();
  return `${today.getFullYear()}/${MONTH_FOLDERS[today.getMonth()]}/${slugify(name)}`;
}

/**
 * The draft checkbox. A new post starts as a draft, but a post with no `draft` key is published
 * (the content collection defaults it to false), so a missing key must not read as the default.
 */
function draftField(): ReturnType<typeof fields.checkbox> {
  const checkbox = fields.checkbox({
    label: 'Draft',
    description: 'Drafts show in dev only: they are left out of the production pages, RSS feed and sitemap.',
    defaultValue: true,
  });
  const parse: typeof checkbox.parse = (value) => (value === undefined ? false : checkbox.parse(value));
  return { ...checkbox, parse, reader: { parse } };
}

/** The front matter and body of a blog post. */
function postSchema(limits: PostLimits, slug: (name: string) => string) {
  return {
    title: fields.slug({
      name: { label: 'Title', validation: { length: { min: 1, max: limits.titleMax } } },
      slug: {
        label: 'File path',
        description: 'Path of the .md file under the collection folder, without the extension. It is also the URL: /posts/<path>/.',
        generate: slug,
      },
    }),
    description: fields.text({
      label: 'Description',
      multiline: true,
      validation: { length: { min: DESCRIPTION_MIN, max: limits.descriptionMax } },
    }),
    publishDate: fields.date({ label: 'Publish date', defaultValue: { kind: 'today' }, validation: { isRequired: true } }),
    updatedDate: fields.date({ label: 'Updated date' }),
    draft: draftField(),
    tags: fields.array(fields.text({ label: 'Tag' }), { label: 'Tags', itemLabel: (props) => props.value }),
    author: fields.text({ label: 'Author' }),
    ogImage: fields.text({ label: 'Open Graph image', description: 'Optional. A generated image is used when this is empty.' }),
    postSlug: fields.text({ label: 'Post slug (legacy)', description: 'Unused: the URL comes from the file path.' }),
    featured: fields.checkbox({ label: 'Featured (legacy)' }),
    order: fields.integer({ label: 'Order (legacy)' }),
    content: fields.markdoc({ label: 'Content', extension: 'md' }),
  };
}

export default config({
  storage: { kind: 'local' },
  ui: { brand: { name: "Nick's Blog" } },
  collections: {
    post: collection({
      label: 'Posts',
      path: 'src/content/post/**',
      slugField: 'title',
      format: { contentField: 'content' },
      entryLayout: 'content',
      columns: ['publishDate', 'draft'],
      previewUrl: '/posts/{slug}/',
      schema: postSchema({ titleMax: 60, descriptionMax: 160 }, datedSlug),
    }),
    delphi: collection({
      label: 'Delphi posts (archive)',
      path: 'src/content/delphi/**',
      slugField: 'title',
      format: { contentField: 'content' },
      entryLayout: 'content',
      columns: ['publishDate', 'draft'],
      previewUrl: '/posts/{slug}/',
      schema: postSchema({ titleMax: 120, descriptionMax: 300 }, slugify),
    }),
  },
});
