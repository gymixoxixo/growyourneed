import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              id.includes("recharts") ||
              id.includes("d3-") ||
              id.includes("victory")
            ) {
              return "charts";
            }
            if (id.includes("i18next") || id.includes("react-i18next")) {
              return "i18n";
            }
            if (
              id.includes("react-dom") ||
              id.includes("react-router") ||
              id.includes("@tanstack/react-query") ||
              id.includes("react-hook-form") ||
              id.includes("@hookform") ||
              id.includes("react-hot-toast") ||
              id.includes("axios")
            ) {
              return "vendor";
            }
            if (id.includes("lucide-react")) {
              return "icons";
            }
          }
        },
      },
    },
  },
});
