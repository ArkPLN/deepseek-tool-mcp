import * as esbuild from "esbuild"
import { chmodSync } from "node:fs"

const isWatch = process.argv.includes("--watch")

/** @type {import('esbuild').BuildOptions}*/
const esOptions = {
  entryPoints: [
    'src/index.ts'
  ],
  bundle: true,
  outfile: 'dist/index.js',
  platform: 'node',
  target: 'node20',
  format: 'esm',
  // node_modules 依赖保持外部引用，避免 axios 等 CJS 包被打进 ESM 产物后动态 require 失效。
  packages: 'external',
  banner: {
    js: '#!/usr/bin/env node',
  },
}

if (isWatch) {
  const ctx = await esbuild.context(esOptions)
  await ctx.watch()
  console.log("Waiting for changes...")
} else {
  await esbuild.build(esOptions)
  chmodSync('dist/index.js', 0o755)
  console.log("Built dist/index.js")
}
