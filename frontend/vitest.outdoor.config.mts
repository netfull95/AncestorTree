/**
 * @project AncestorTree
 * @file vitest.outdoor.config.mts
 * @description Isolated outdoor tests without environment files or live services.
 * @version 1.0.0
 * @updated 2026-12-09
 */
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  test: { environment: 'node', include: ['src/lib/__tests__/game-outdoor.test.ts', 'src/lib/__tests__/game-context.test.ts', 'src/app/api/game/outdoor/route.test.ts'] },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
});
