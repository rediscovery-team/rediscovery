import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 網站放在 https://rediscovery.web.app 根目錄
export default defineConfig({
  plugins: [react()],
  base: '/',
});
