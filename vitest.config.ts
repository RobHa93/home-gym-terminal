import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['{frontend,backend,shared,scripts}/**/*.test.ts'],
  },
});
