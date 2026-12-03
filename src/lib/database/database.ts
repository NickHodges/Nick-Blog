import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';

/**
 * The blog's Cloudflare D1 database (the `DB` binding in wrangler.jsonc), through Drizzle.
 * `astro dev` and `astro preview` use Wrangler's local copy under .wrangler/, never the live one.
 */
export const blogDatabase = drizzle(env.DB);

export type BlogDatabase = typeof blogDatabase;
