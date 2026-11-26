import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: realpathSync(fileURLToPath(new URL(".", import.meta.url))),
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      include: ["src/App.tsx", "src/{api,components,pages,ui}/**/*.{ts,tsx}"],
      exclude: ["src/api/types.ts", "**/*.test.*"],
      reportsDirectory: "node_modules/.coverage",
      reporter: ["text", "json-summary"],
    },
  },
});
