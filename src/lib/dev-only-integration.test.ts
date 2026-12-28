import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AstroIntegration } from 'astro';
import { devOnly } from './dev-only-integration.ts';

type SetupHook = NonNullable<AstroIntegration['hooks']['astro:config:setup']>;
type SetupOptions = Parameters<SetupHook>[0];
type Command = SetupOptions['command'];

/** Run the wrapped integration's setup hook for `command`, and say whether the real one ran. */
async function setupRanFor(command: Command): Promise<boolean> {
  let ran = false;
  const integration = devOnly({
    name: 'recorder',
    hooks: {
      'astro:config:setup': () => {
        ran = true;
      },
    },
  });
  await integration.hooks['astro:config:setup']?.({ command } as SetupOptions);
  return ran;
}

describe('devOnly', () => {
  it('runs the setup hook under astro dev', async () => {
    assert.equal(await setupRanFor('dev'), true);
  });

  it('skips the setup hook under astro build', async () => {
    assert.equal(await setupRanFor('build'), false);
  });

  it('skips the setup hook under astro preview', async () => {
    assert.equal(await setupRanFor('preview'), false);
  });

  it('skips the setup hook under astro sync', async () => {
    assert.equal(await setupRanFor('sync'), false);
  });

  it('keeps the name of the integration it wraps', () => {
    assert.equal(devOnly({ name: 'recorder', hooks: {} }).name, 'recorder');
  });
});
