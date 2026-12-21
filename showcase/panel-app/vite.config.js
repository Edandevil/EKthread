import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
// The tray panel builds into the spot the Rust shell already loads: dist/panel/.
export default defineConfig({
  plugins: [react()],
  base: './',
  resolve: { alias: { '@': path.join(root, 'src'), cn: path.join(root, 'src/lib/utils.js') } },
  build: { outDir: '../tauri/dist/panel', emptyOutDir: true },
});
