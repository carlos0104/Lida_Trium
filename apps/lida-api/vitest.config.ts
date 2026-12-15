import { defineConfig } from 'vitest/config';

// Um arquivo por vez: todos usam o mesmo banco temporário.
export default defineConfig({ test: { fileParallelism: false, testTimeout: 30_000, hookTimeout: 60_000 } });
