import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The mobile app's own import alias, from its tsconfig.
  resolve: { alias: [{ find: /^@\//, replacement: fileURLToPath(new URL('./apps/mobile/', import.meta.url)) }] },
  test: {
    include: [
      'packages/**/*.test.ts',
      'apps/api/**/*.test.ts',
      'apps/mobile/src/gamification/**/*.test.ts',
      'apps/mobile/src/voice/**/*.test.ts',
      'apps/mobile/src/data/**/*.test.ts',
      'apps/mobile/src/run/**/*.test.ts',
      'apps/mobile/src/ui/**/*.test.ts',
    ],
    environment: 'node',
  },
});
