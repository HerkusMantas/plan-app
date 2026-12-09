import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Tauri's devUrl in src-tauri/tauri.conf.json points at this exact port; if Vite
  // silently picked another one, the desktop window would open on a blank page.
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // Rust build output changes constantly during `tauri dev`; watching it makes
      // Vite reload the page on every cargo rebuild.
      ignored: ['**/src-tauri/**'],
    },
  },
  // Keep Rust compiler output visible in the same terminal during `tauri dev`.
  clearScreen: false,
  build: {
    // main.tsx uses top-level await. WebView2 (Windows), WKWebView (macOS 12+) and
    // WebKitGTK all support ES2022, so there's no reason to transpile down.
    target: 'es2022',
  },
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});
