import { defineConfig } from 'drizzle-kit';

// Generates SQL migrations only (`npm run db:generate`). It holds no credentials and connects
// to nothing: Wrangler applies ./migrations to the D1 database (`npm run db:local`, `db:remote`).
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/lib/database/schema.ts',
  out: './migrations',
});
