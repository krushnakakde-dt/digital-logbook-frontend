import path from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: {
    port: 5173,
    strictPort: true,
    // The browser talks to one origin; Vite forwards /api to the Go backend.
    proxy: {
      "/api": { target: process.env.API_TARGET ?? "http://localhost:8081", changeOrigin: false },
    },
  },
});
