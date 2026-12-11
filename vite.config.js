import { defineConfig } from 'vite';

// base를 상대 경로('./')로 두면 GitHub Pages(/yongsan/)와 Capacitor(앱 내부 파일) 양쪽에서 그대로 동작한다.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } },
  },
  server: { host: true },
});
