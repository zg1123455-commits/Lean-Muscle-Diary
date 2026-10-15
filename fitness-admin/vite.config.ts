import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 管理后台部署在 /admin/ 下，接口走同域 /admin/api（开发时由下面的代理、部署后由 Nginx 转发到后端），不需要跨域
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: { port: 5173, proxy: { '/admin/api': process.env.BACKEND_URL || 'http://localhost:8080' } },
  build: { sourcemap: false, chunkSizeWarningLimit: 1500 }
});
