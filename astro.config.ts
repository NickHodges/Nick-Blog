import { defineConfig, envField, fontProviders } from 'astro/config';
import mdx from '@astrojs/mdx';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import remarkUnwrapImages from 'remark-unwrap-images';
import rehypeExternalLinks from 'rehype-external-links';
import { remarkReadingTime } from './src/utils/remark-reading-time';
import icon from 'astro-icon';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import respectify from '@respectify/astro';
import { COMMENTS_API_PATH } from './src/lib/comments-config';
import { devOnly } from './src/lib/dev-only-integration';
import { keystaticLocal } from './src/lib/keystatic/keystatic-local';

import astroStarlightRemarkAsides from 'astro-starlight-remark-asides';
import remarkDirective from 'remark-directive';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.nickhodges.com/',
  output: 'server',
  adapter: cloudflare({
    // Prerendered routes (the OG images) read fonts with node:fs and use native modules
    prerenderEnvironment: 'node',
    // Sharp at build time for prerendered pages; on-demand pages serve images unchanged
    imageService: 'compile',
  }),
  session: {
    // Stored in Workers KV: the adapter configures the SESSION binding (wrangler.jsonc)
    cookie: {
      name: 'session',
      sameSite: 'lax',
      secure: true,
    },
    ttl: 604800, // 7 days in seconds
  },
  markdown: {
    syntaxHighlight: 'prism',
    // The remark/rehype pipeline; Astro 7's default (Sätteri) doesn't run these plugins
    processor: unified({
      remarkPlugins: [remarkUnwrapImages, remarkReadingTime, remarkDirective, astroStarlightRemarkAsides],
      rehypePlugins: [
        [
          rehypeExternalLinks,
          {
            target: '_blank',
            rel: ['nofollow', 'noopener', 'noreferrer'],
          },
        ],
      ],
      remarkRehype: {
        footnoteLabelProperties: {
          className: [''],
        },
      },
    }),
  },
  integrations: [
    respectify({
      runtime: './src/respectify.runtime.ts',
      commentsApiPath: COMMENTS_API_PATH,
    }),
    icon(),
    sitemap(),
    mdx(),
    // The Keystatic post editor at /keystatic (keystatic.config.ts), and the React its admin UI needs.
    // Development only: neither reaches the production build
    devOnly(react()),
    devOnly(keystaticLocal()),
  ],
  // Astro 6's whitespace handling; Astro 7's default ('jsx') runs adjacent inline elements together
  compressHTML: true,
  // https://docs.astro.build/en/guides/prefetch/
  prefetch: true,
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Roboto Mono',
      cssVariable: '--font-mono',
      options: {
        variants: [
          {
            src: ['./src/assets/roboto-mono-regular.ttf'],
            weight: 400,
            style: 'normal',
          },
          {
            src: ['./src/assets/roboto-mono-700.ttf'],
            weight: 700,
            style: 'normal',
          },
        ],
      },
    },
  ],
  env: {
    schema: {
      RESPECTIFY_EMAIL: envField.string({ context: 'server', access: 'secret' }),
      RESPECTIFY_API_KEY: envField.string({ context: 'server', access: 'secret' }),
      ADMIN_EMAIL: envField.string({ context: 'server', access: 'secret' }),
      ADMIN_PASSWORD: envField.string({ context: 'server', access: 'secret' }),
      // New-comment emails (src/lib/comments/). Optional: without all three, no email is sent
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      COMMENT_NOTIFICATION_FROM: envField.string({ context: 'server', access: 'secret', optional: true }),
      COMMENT_NOTIFICATION_TO: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Umami analytics (src/components/Umami.astro). Optional: without both, no tracker is rendered.
      // Public and read at build time: pages are prerendered, so these are not Worker secrets
      PUBLIC_UMAMI_SCRIPT_URL: envField.string({ context: 'client', access: 'public', optional: true, url: true }),
      PUBLIC_UMAMI_WEBSITE_ID: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@components': '/src/components',
      },
    },
    optimizeDeps: {
      exclude: ['@resvg/resvg-js'],
    },
  },
});
