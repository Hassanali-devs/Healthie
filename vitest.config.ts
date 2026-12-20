import { defineConfig } from 'vitest/config';

export default defineConfig({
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
