import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/components/organization/*.test.ts'],
    environment: 'node',
  },
});
