import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/__tests__/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@/frontend": path.resolve(__dirname, "src/frontend"),
      "@/backend": path.resolve(__dirname, "src/backend"),
      "@/database": path.resolve(__dirname, "src/database"),
      "@": path.resolve(__dirname),
    },
  },
});
