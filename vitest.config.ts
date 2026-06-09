import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 15000,
    setupFiles: ["tests/setup.ts"],
    coverage: {
      exclude: [
        "**/*.d.ts",
        "**/dist/**",
        "**/dist-types/**",
        "**/node_modules/**",
        ".lighthouseci/**",
        "apps/web/**",
        "backend/knexfile.ts",
        "backend/migrations/**",
        "coverage/**",
        "dist/**",
        "mobile/**",
        "node_modules/**",
        "playwright-report/**",
        "scripts/**",
        "test-results/**",
        "tests/**",
      ],
      include: ["backend/**/*.ts", "packages/*/src/**/*.{ts,tsx}", "shared/**/*.ts"],
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "coverage/root",
    },
  },
});
