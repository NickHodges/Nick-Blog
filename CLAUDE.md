# Nick's Blog Project Guide

## Build Commands

- `npm run dev` - Start development server (localhost:4321)
- `npm run build` - Production build (`astro build`)
- `npm run build:ci` - Same build, for CI
- `npm run db:local` - Apply `./migrations` to the local D1 database (under `.wrangler/`, git-ignored)
- `npm run db:remote` - Apply `./migrations` to the live D1 database
- `npm run db:generate` - Generate a migration from `src/lib/database/schema.ts`
- `npm run deploy` - Build and deploy to Cloudflare Workers
- `npm run preview` - Preview production build locally
- `npm run check` - Type check with `astro check`
- `npm test` - Run unit tests

## Pre-commit Checks

Run lint before committing:

```bash
npm run lint
```

## Project-Specific Details

### Content Collections

Blog content uses Astro content collections defined in `src/content.config.ts`:

- `post` — main blog posts in `src/content/post/`
- `delphi` — archived Embarcadero/Delphi posts in `src/content/delphi/`
- `info` — static info/legal pages in `src/content/info/`

Both `post` and `delphi` render at `/posts/[slug]`.

Production builds hide drafts and pre-published posts (a future `publishDate`); dev shows both. The filter is `isPublished` in `src/data/published.ts`, applied by `getPublishedEntries` in `src/data/collection-helpers.ts`. A daily 13:00 UTC cron in `.github/workflows/ci.yml` redeploys when a post comes due, so a future-dated post goes live on its date (morning US Eastern) without a push.

### UI

- Tailwind CSS 4 via `@tailwindcss/vite`, configured in `src/styles/global.css` (`@theme`, dark variant on `data-theme`); `tailwind.config.ts` holds only the custom `prose-cactus` typography, loaded with `@config`
- Astro components with minimal client-side JavaScript (custom elements)
- No React runtime on pages

### Authentication

- Single admin account via `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars
- Astro Sessions API with Workers KV (the `SESSION` binding, configured by the adapter)
- Login at `/login`; session cookie name is `session`
- Middleware in `src/middleware/index.ts` hydrates `context.locals.isAuthenticated`

### Backend Integration

- Astro Actions in `src/actions/` for comments and auth
- Comments are stored in the blog's own Cloudflare D1 database (the `DB` binding in `wrangler.jsonc`) through Drizzle ORM and `@respectify/astro/sqlite` — nothing to do with the Respectify (respectify.ai) databases
- `src/lib/database/database.ts` connects (`drizzle-orm/d1`); `astro dev` and `astro preview` use Wrangler's local copy, so local work never writes live comments
- `src/lib/database/schema.ts` holds the tables: `Comment` (the one Astro DB first created) and `RateLimitHit`; drizzle-kit only generates SQL into `./migrations`, Wrangler applies it
- Login and comment rate limits are counted in `RateLimitHit` (`src/lib/rate-limit.ts`), loaded on demand by the middleware because the D1 binding does not exist while prerendering in Node
- Comment moderation via `@respectify/astro` npm integration
- Comments fetched at runtime via `/api/comments` on prerendered post pages

### Commenting System

- `@respectify/astro` integration in `astro.config.ts` (`runtime: './src/respectify.runtime.ts'`, custom `commentsApiPath: '/api/comments'`)
- `src/respectify.runtime.ts` holds the comment store and `getPostUrl` (functions can't go in `astro.config`)
- Comments submitted via `comments.submit` action (`respectifyCommentActions`)
- Every stored comment is emailed to the owner through Resend: `src/lib/comments/` wraps the comment store, `src/lib/email/` sends (plain `fetch`, no SDK); off unless `RESEND_API_KEY`, `COMMENT_NOTIFICATION_FROM` and `COMMENT_NOTIFICATION_TO` are all set
- Comment list loaded client-side from `/api/comments?slug=...`
- Admin delete via `comments.delete` action
- UI: `<CommentSection />` from `@respectify/astro/components/CommentSection.astro`

### Search

- Pagefind indexes prerendered HTML at build time
- Postbuild script: `pagefind --site dist/client/`
- Search UI in `src/components/Search.astro` (production builds only)

### Post Editor (Keystatic)

- Keystatic in local storage mode at `/keystatic`, under `npm run dev` only; schema in `keystatic.config.ts` (mirrors `src/content.config.ts`, plus the legacy `featured` and `order` keys)
- `devOnly()` (`src/lib/dev-only-integration.ts`) keeps it and `@astrojs/react` out of builds; React is only for Keystatic's admin UI
- `src/lib/keystatic/keystatic-local.ts` replaces the `@keystatic/astro` integration: the admin page is an Astro route, but the file API is Vite dev-server middleware in Node, because Astro routes run in the Workers runtime with no filesystem
- Edits `.md` posts in `post` and `delphi`; `.mdx` posts are edited by hand
- Post dates are `YYYY-MM-DD` (Keystatic's date field cannot read other formats)

### Analytics

- Umami Cloud, through `src/components/Umami.astro` in `BaseHead.astro`; production builds only, and only on the `site` hostname (`data-domains`)
- Off unless `PUBLIC_UMAMI_SCRIPT_URL` and `PUBLIC_UMAMI_WEBSITE_ID` are set at build time (public `astro:env` values, set in the `deploy` job in `.github/workflows/ci.yml`, not Worker secrets)
- Loaded outside the cookie banner (no cookies); Google Ads and AdSense stay behind it

### Deployment

- Cloudflare Workers with `@astrojs/cloudflare` (`wrangler.jsonc`); see `CLOUDFLARE_SETUP.md`
- A push to `main` deploys through the `deploy` job in `.github/workflows/ci.yml`, after the checks pass (GitHub secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`)
- `output: 'server'` with most pages prerendered (in Node: `prerenderEnvironment: 'node'`)
- Server code runs in the Workers runtime, in dev too: no filesystem, no native modules, no timers outside a request
- Security headers: `public/_headers` for static assets, `src/lib/security-headers.ts` for Worker responses — keep them in step
- `nickhodges.com` redirects to `www.nickhodges.com` through a Redirect Rule in the Cloudflare dashboard (not in this repo); logins are per hostname, so `www` is the only one served
- Requires the admin and Respectify credentials as Worker secrets

## File Organization

- Components in `src/components/`
- API routes in `src/pages/api/`
- Layouts in `src/layouts/`
- Utility functions in `src/lib/`
- Actions in `src/actions/`
- Blog content in `src/content/post/` and `src/content/delphi/`

## Documentation

- https://docs.astro.build/en/getting-started/
