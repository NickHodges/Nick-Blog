This is Nick's Homepage

## How to publish a post

Posts are Markdown files in `src/content/post/`. [Keystatic](https://keystatic.com) is a local editor for them: it runs only with the dev server and writes straight to those files.

1. Run `npm run dev` and open <http://localhost:4321/keystatic>.
2. Choose **Posts**, then **Add**.
3. Fill in the **Title** and **Description** (20 to 160 characters) and write the post.
   - **File path** is filled in from the title as `<year>/<month>/<title>`. It is both the file (`src/content/post/<path>.md`) and the URL (`/posts/<path>/`), so don't change it once a post is live.
   - **Publish date** defaults to today.
4. Click **Create**. A new post starts with **Draft** ticked: it shows on the dev site but is left out of the production pages, RSS feed and sitemap.
5. Check it at `http://localhost:4321/posts/<path>/`.
6. When it's ready, untick **Draft** and click **Save**.
7. Commit the new file and push to `main`. The push deploys the site.

Notes:

- Keystatic edits `.md` posts. A `.mdx` post (one that imports components) is edited by hand.
- Saving an older post through Keystatic rewrites its front matter in Keystatic's own layout, so expect a larger diff than the words you changed.
