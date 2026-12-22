import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['firebase/*.test.ts'], testTimeout: 15000, fileParallelism: false } });
