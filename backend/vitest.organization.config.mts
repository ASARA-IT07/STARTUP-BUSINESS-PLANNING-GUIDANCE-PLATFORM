import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/organization/*.test.ts'],
    fileParallelism: false,
    env: {
      LLM_PROVIDER: 'demo',
      AUTH_MODE: 'dev',
      JWT_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
    },
  },
});
