import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

import { API_CONTRACT_HASH } from "./apiContractHash.ts";

export default defineConfig({
  define: {
    __API_CONTRACT_HASH__: JSON.stringify(API_CONTRACT_HASH),
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
});
