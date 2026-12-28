import type { AstroIntegration } from 'astro';

/**
 * Wrap an integration so it only takes effect under `astro dev`.
 * For `astro build`, `astro preview` and `astro sync` its setup hook never runs, so it adds
 * no routes, renderers or Vite plugins, and the production build is the same as without it.
 */
export function devOnly(integration: AstroIntegration): AstroIntegration {
  const setup = integration.hooks['astro:config:setup'];
  if (setup === undefined) return integration;

  return {
    ...integration,
    hooks: {
      ...integration.hooks,
      'astro:config:setup': async (options) => {
        if (options.command === 'dev') await setup(options);
      },
    },
  };
}
