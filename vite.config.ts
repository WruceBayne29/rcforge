/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

/**
 * Preloads the Latin files of the two typefaces so the sheet is first drawn in its own type and
 * does not reflow when the fonts arrive.
 */
function preloadFonts(): Plugin {
  const wanted = [/source-serif-4-latin-opsz-normal/, /source-sans-3-latin-wght-normal/];
  return {
    name: 'rcforge-preload-fonts',
    apply: 'build',
    transformIndexHtml(_html, ctx) {
      const files = Object.keys(ctx.bundle ?? {}).filter(
        (f) => f.endsWith('.woff2') && wanted.some((w) => w.test(f)),
      );
      return files.map((f) => ({
        tag: 'link',
        attrs: { rel: 'preload', href: `./${f}`, as: 'font', type: 'font/woff2', crossorigin: '' },
        injectTo: 'head' as const,
      }));
    },
  };
}

// Relative base so the build works on GitHub Pages (/frameforge/) and locally.
export default defineConfig({
  base: './',
  plugins: [react(), preloadFonts()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/is456/**/*.ts'],
      exclude: ['**/*.test.ts', '**/index.ts', '**/types.ts'],
      reporter: ['text', 'json-summary', 'html'],
      thresholds: { lines: 90, functions: 90, statements: 90, branches: 80 },
    },
  },
});
