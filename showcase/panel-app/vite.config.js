import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
// The tray panel builds into the spot the Rust shell already loads: dist/panel/.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  resolve: { alias: [{ find: '@', replacement: path.join(root, 'src') }, { find: /^ui\//, replacement: path.join(root, 'src/ui/') }, { find: 'cn', replacement: path.join(root, 'src/lib/utils.js') }] },
  build: { outDir: '../tauri/dist/panel', emptyOutDir: true },
});
