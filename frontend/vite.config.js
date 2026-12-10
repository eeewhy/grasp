import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // 백엔드(Spring Boot, 기본 8080)로 /api 요청을 그대로 넘겨준다.
    // 같은 origin(localhost:5173)으로 보이게 되어 세션 쿠키·CSRF 쿠키가 별다른 CORS 설정 없이 그대로 동작한다.
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
})
