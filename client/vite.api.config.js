// Packs the Express API into ONE file (server/dist/vercel.js) for Vercel. Why: sanitize-html loads an
// ES module with require(), which works in normal Node but is refused by Vercel's runtime.
// Every other library stays a normal dependency in server/node_modules.
import fs from 'node:fs';
import { defineConfig } from 'vite';

const { dependencies } = JSON.parse(fs.readFileSync(new URL('../server/package.json', import.meta.url), 'utf8'));

export default defineConfig({
  publicDir: false,
  ssr: { noExternal: true, external: Object.keys(dependencies).filter((d) => d !== 'sanitize-html') },
  build: {
    ssr: '../server/src/vercel.js',
    outDir: '../server/dist',
    emptyOutDir: true,
    minify: false, // readable error logs
    rollupOptions: { output: { entryFileNames: 'vercel.js' } },
  },
});
