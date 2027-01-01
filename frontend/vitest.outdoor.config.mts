/**
 * @project AncestorTree
 * @file vitest.outdoor.config.mts
 * @description Isolated outdoor tests without environment files or live services.
 * @version 1.0.1
 * @updated 2027-01-01
 */
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  test: { environment: 'node', include: ['src/lib/__tests__/game-*.test.ts', 'src/app/api/game/outdoor/route.test.ts'] },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
