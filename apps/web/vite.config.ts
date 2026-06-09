import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig } from "vite";

const appVersion =
  process.env.APP_BUILD_ID ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.GITHUB_SHA ||
  new Date().toISOString();

const manualChunkMatchers = [
  { name: "livekit", patterns: ["livekit-client"] },
  { name: "charts", patterns: ["recharts", "d3-", "victory"] },
  { name: "i18n", patterns: ["i18next", "react-i18next"] },
  {
    name: "vendor",
    patterns: [
      "react-dom",
      "react-router",
      "@tanstack/react-query",
      "react-hook-form",
      "@hookform",
      "react-hot-toast",
      "axios",
    ],
  },
  { name: "icons", patterns: ["lucide-react"] },
] as const;

function getManualChunkName(id: string): string | undefined {
  if (!id.includes("node_modules")) {
    return;
  }

  return manualChunkMatchers.find(({ patterns }) =>
    patterns.some((pattern) => id.includes(pattern)),
  )?.name;
}

export default defineConfig(({ mode }) => {
  const analyzeBundle = mode === "analyze" || process.env.ANALYZE_BUNDLE === "true";

  return {
    cacheDir: "../../node_modules/.vite/apps/web",
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
    },
    plugins: [
      react(),
      tailwindcss(),
      analyzeBundle
        ? visualizer({
            brotliSize: true,
            filename: "dist/stats.html",
            gzipSize: true,
            template: "treemap",
          })
        : undefined,
    ],
    resolve: {
      alias: {
        "@eduflow/ui": fileURLToPath(new URL("../../packages/ui/src", import.meta.url)),
        "@eduflow/utils": fileURLToPath(new URL("../../packages/utils/src", import.meta.url)),
      },
    },
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            return getManualChunkName(id);
          },
        },
      },
    },
  };
});
