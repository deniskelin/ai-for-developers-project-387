import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { alias } from "../vite.alias.ts";

const root = import.meta.dirname;

export default defineConfig({
  root,
  plugins: [react(), tailwindcss()],
  resolve: { alias },
  server: {
    proxy: {
      "/api": "http://localhost:3000",
      "/health": "http://localhost:3000",
      "/robots.txt": "http://localhost:3000",
    },
  },
  build: {
    outDir: path.resolve(root, "../dist/client"),
    emptyOutDir: true,
  },
});
