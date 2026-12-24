import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Relative paths, so one build works at /k on the hub, at the root on port 8003, and inside the website.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 } });
