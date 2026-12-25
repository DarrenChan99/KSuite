import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// Relative paths, so one build works at /k on the hub, at the root on port 8003, and inside the website.
// The Field panel imports the website's field (site/components/field.ts), which must use this folder's three.
export default defineConfig({ base: './', plugins: [react()], resolve: { dedupe: ['three'] }, server: { fs: { allow: ['../..'] } }, build: { chunkSizeWarningLimit: 1500, assetsInlineLimit: 0 } });
