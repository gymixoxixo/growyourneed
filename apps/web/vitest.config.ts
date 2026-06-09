import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@eduflow/ui": fileURLToPath(new URL("../../packages/ui/src", import.meta.url)),
      "@eduflow/utils": fileURLToPath(new URL("../../packages/utils/src", import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["src/test/setup.ts"],
    testTimeout: 15000,
    coverage: {
      exclude: [
        "**/*.d.ts",
        "coverage/**",
        "dist/**",
        "dist-types/**",
        "node_modules/**",
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/test/**",
      ],
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "../../coverage/web",
    },
  },
});
