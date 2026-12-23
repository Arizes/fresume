import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `npm run dev:api` serves the chat API next to the Vite dev server.
  server: {
    proxy: { '/api': 'http://127.0.0.1:8787' },
    // Wrangler writes its cache here on every request, which would reload the page mid-chat.
    watch: { ignored: ['**/.wrangler/**'] },
  },
});
