import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./migrations');
  return {
    plugins: [
      cloudflareTest({
        wrangler: { configPath: './wrangler.toml' },
        miniflare: {
          bindings: {
            TEST_MIGRATIONS: migrations,
            JWT_SECRET: 'test-secret-0123456789abcdef0123456789',
            GEMINI_API_KEY: 'test-gemini-key',
            AI_DAILY_LIMIT_GUEST: '1',
            ALLOWED_ORIGINS: 'https://party.haxan.com.br,http://localhost:9998,http://localhost:5173',
          },
        },
      }),
    ],
    test: { setupFiles: ['./test/apply-migrations.ts'] },
  };
});
