import type { AstroIntegration, AstroIntegrationLogger } from 'astro';
import { mkdirSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { fileURLToPath } from 'node:url';
import { type Connect, type Plugin, runnerImport } from 'vite';

import type { KeystaticApiHandler } from './api-handler';

const API_PREFIX = '/api/keystatic';
const CONFIG_MODULE = 'virtual:keystatic-config';
const CONFIG_FILE = 'keystatic.config.ts';
/** The API writes files, so it only answers requests addressed to this machine. */
const LOCAL_HOSTNAMES: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

interface ApiHandlerModule {
  createKeystaticApiHandler: (root: string) => KeystaticApiHandler;
}

/** The hostname of a `Host` header, without the port. */
function hostnameOf(host: string | undefined): string | undefined {
  if (host === undefined) return undefined;
  try {
    return new URL(`http://${host}`).hostname;
  } catch {
    return undefined;
  }
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks);
}

/** The Node request as the web `Request` Keystatic's handler takes. */
async function toWebRequest(req: Connect.IncomingMessage, host: string): Promise<Request> {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  const method = req.method ?? 'GET';
  const url = new URL(req.originalUrl ?? req.url ?? '/', `http://${host}`);
  if (method === 'GET' || method === 'HEAD') return new Request(url, { method, headers });
  return new Request(url, { method, headers, body: new Uint8Array(await readBody(req)) });
}

/**
 * The Vite plugin behind the integration: points the admin UI at keystatic.config.ts and answers
 * `/api/keystatic/*` from the dev server's own Node process.
 */
function keystaticLocalPlugin(root: string, logger: AstroIntegrationLogger): Plugin {
  const configPath = fileURLToPath(new URL(CONFIG_FILE, `file://${root}/`));
  const handlerPath = fileURLToPath(new URL('./api-handler.ts', import.meta.url));
  let handler: Promise<KeystaticApiHandler> | undefined;

  const loadHandler = async (): Promise<KeystaticApiHandler> => {
    const { module } = await runnerImport<ApiHandlerModule>(handlerPath);
    return module.createKeystaticApiHandler(root);
  };

  const respond = async (req: Connect.IncomingMessage, res: ServerResponse): Promise<void> => {
    const host = req.headers.host;
    const hostname = hostnameOf(host);
    if (host === undefined || hostname === undefined || !LOCAL_HOSTNAMES.has(hostname)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    handler ??= loadHandler();
    const handle = await handler;
    const response = await handle(await toWebRequest(req, host));

    res.statusCode = response.status ?? 200;
    new Headers(response.headers).forEach((value, name) => res.setHeader(name, value));
    res.end(response.body ?? undefined);
  };

  return {
    name: 'keystatic-local',
    resolveId(id) {
      return id === CONFIG_MODULE ? configPath : null;
    },
    configureServer(server) {
      // A changed schema must reach the API as well as the admin UI
      server.watcher.on('change', (file) => {
        if (file === configPath) handler = undefined;
      });
      server.middlewares.use(API_PREFIX, (req, res) => {
        respond(req, res).catch((error: Error) => {
          handler = undefined;
          logger.error(`Keystatic API request failed: ${error.message}`);
          if (!res.headersSent) res.statusCode = 500;
          res.end('Internal Server Error');
        });
      });
    },
  };
}

/**
 * Keystatic's admin UI at `/keystatic`, in local storage mode.
 *
 * It stands in for the `@keystatic/astro` integration, whose API route cannot work here: with the
 * Cloudflare adapter every Astro route runs in the Workers runtime, in dev too, where there is no
 * filesystem to read posts from or write them to. So the admin page stays an Astro route (it is
 * client-rendered) and the API is served by the dev server itself, in Node.
 *
 * Wrap it in `devOnly()`: it must not be part of a build.
 */
export function keystaticLocal(): AstroIntegration {
  return {
    name: 'keystatic-local',
    hooks: {
      'astro:config:setup': ({ config, injectRoute, logger, updateConfig }) => {
        const root = fileURLToPath(config.root).replace(/\/$/, '');

        // The same list of client entry points @keystatic/astro gives Vite's dependency scan
        const dotAstroDir = new URL('./.astro/', config.root);
        mkdirSync(dotAstroDir, { recursive: true });
        writeFileSync(new URL('keystatic-imports.js', dotAstroDir), 'import "@keystatic/astro/ui";\nimport "@keystatic/core/ui";\n');

        updateConfig({
          vite: {
            plugins: [keystaticLocalPlugin(root, logger)],
            optimizeDeps: { entries: ['keystatic.config.*', '.astro/keystatic-imports.js'] },
          },
        });

        injectRoute({
          entrypoint: '@keystatic/astro/internal/keystatic-astro-page.astro',
          pattern: '/keystatic/[...params]',
          prerender: false,
        });
      },
    },
  };
}
