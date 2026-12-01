import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: { MAXMIND_ACCOUNT_ID: 'test-account', MAXMIND_LICENSE_KEY: 'test-key' },
      },
    }),
  ],
});
