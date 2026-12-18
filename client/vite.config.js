import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In development the browser talks to Vite (localhost:5173) and Vite forwards /api and
// /uploads to the Express server. So the browser sees ONE origin, which is exactly what
// makes our SameSite=Strict cookies work. In production Vercel does the same with a rewrite.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000',
    },
  },
  test: { environment: 'node' },
});
