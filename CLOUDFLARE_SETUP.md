# Cloudflare Setup

The blog runs as a Cloudflare Worker (`wrangler.jsonc`): prerendered pages are static assets, and
login, comments and Actions run in the Worker. Comments and rate-limit hits live in a D1 database
(binding `DB`); sessions live in Workers KV (binding `SESSION`).

## Local development

```bash
npm run db:local   # once, and after adding a migration: creates the local D1 database
npm run dev
```

The local database and sessions are kept under `.wrangler/` (git-ignored). Local work never
touches the live database. Secrets are read from `.env`.

## First deployment

1. `npx wrangler login`
2. `npm run deploy`: builds and deploys. Wrangler creates the D1 database and the KV namespace
   on the first deploy.
3. `npm run db:remote`: applies `./migrations` to the live D1 database.
4. Set the secrets, once each: `npx wrangler secret put <NAME>` for `ADMIN_EMAIL`,
   `ADMIN_PASSWORD`, `RESPECTIFY_EMAIL` and `RESPECTIFY_API_KEY`. For an email on every new
   comment, also `RESEND_API_KEY`, `COMMENT_NOTIFICATION_FROM` (an address on a domain verified
   in Resend) and `COMMENT_NOTIFICATION_TO`; without all three, comments work and no email is sent.
5. Import the existing comments from Turso into the `Comment` table (rows only: the migration
   already created the table), then compare row counts on both sides.
6. Add the custom domain to the Worker. The domain's DNS must be on Cloudflare.

## Schema changes

Edit `src/lib/database/schema.ts`, then `npm run db:generate`, `npm run db:local`, and
`npm run db:remote` when deploying.

## Automatic deploys

A push to `main` runs `.github/workflows/ci.yml`. When the checks pass, its `deploy` job applies
`./migrations` to the live database and deploys the Worker. It needs two GitHub Actions secrets:
`CLOUDFLARE_API_TOKEN` (a token that can edit Workers, KV and D1) and `CLOUDFLARE_ACCOUNT_ID`.
`npm run deploy` still deploys by hand.
