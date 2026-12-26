import { defineConfig } from 'tsup'

const shared = { sourcemap: true, target: 'es2022', splitting: false } as const

export default defineConfig([
  {
    ...shared,
    entry: ['src/index.ts', 'src/components/index.ts'],
    format: ['esm'],
    dts: true,
    clean: true,
  },
  {
    // dist/player.global.js: inlined into exported pages, so it carries its
    // dependencies and no source map.
    ...shared,
    entry: ['src/player.ts'],
    format: ['iife'],
    globalName: 'VersoPlayer',
    sourcemap: false,
    minify: true,
  },
])
