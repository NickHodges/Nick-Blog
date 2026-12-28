import { makeGenericAPIRouteHandler } from '@keystatic/core/api/generic';

import keystaticConfig from '../../../keystatic.config';

/** Answers one request to Keystatic's API. */
export type KeystaticApiHandler = ReturnType<typeof makeGenericAPIRouteHandler>;

/**
 * Keystatic's local-mode API: it lists, reads and writes the content files under `root`.
 * It needs the real filesystem, so it runs in Node (see keystatic-local.ts), never in the Worker.
 */
export function createKeystaticApiHandler(root: string): KeystaticApiHandler {
  return makeGenericAPIRouteHandler({ config: keystaticConfig, localBaseDirectory: root });
}
