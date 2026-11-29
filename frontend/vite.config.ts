import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

import { API_CONTRACT_HASH } from "./apiContractHash.ts";

export default defineConfig({
  define: {
    __API_CONTRACT_HASH__: JSON.stringify(API_CONTRACT_HASH),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
      },
      pwaAssets: {
        config: true,
      },
      manifest: {
        name: "배당 대시보드",
        short_name: "배당",
        lang: "ko",
        display: "standalone",
        start_url: "/",
        theme_color: "#0f766e",
        background_color: "#ffffff",
      },
    }),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:8080",
    },
  },
});
