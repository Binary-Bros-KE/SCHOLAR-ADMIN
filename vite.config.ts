import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    headers: { "Cache-Control": "no-store" },
    proxy: {
      "/admin": {
        target: process.env.SCHOLAR_API_TARGET || "http://127.0.0.1:3000",
        changeOrigin: true,
      },
    },
  },
  build: { outDir: "dist", emptyOutDir: true },
  preview: { port: 5274, strictPort: true },
});
