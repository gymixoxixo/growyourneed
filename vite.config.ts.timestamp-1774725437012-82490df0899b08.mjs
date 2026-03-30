// vite.config.ts
import tailwindcss from "file:///C:/Users/Gymix/Desktop/growyourneed/node_modules/@tailwindcss/vite/dist/index.mjs";
import react from "file:///C:/Users/Gymix/Desktop/growyourneed/node_modules/@vitejs/plugin-react/dist/index.js";
import { defineConfig } from "file:///C:/Users/Gymix/Desktop/growyourneed/node_modules/vite/dist/node/index.js";
var vite_config_default = defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("recharts") || id.includes("d3-") || id.includes("victory")) {
              return "charts";
            }
            if (id.includes("i18next") || id.includes("react-i18next")) {
              return "i18n";
            }
            if (id.includes("react-dom") || id.includes("react-router") || id.includes("@tanstack/react-query") || id.includes("react-hook-form") || id.includes("@hookform") || id.includes("react-hot-toast") || id.includes("axios")) {
              return "vendor";
            }
            if (id.includes("lucide-react")) {
              return "icons";
            }
          }
        }
      }
    }
  }
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsidml0ZS5jb25maWcudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxHeW1peFxcXFxEZXNrdG9wXFxcXGdyb3d5b3VybmVlZFwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcR3ltaXhcXFxcRGVza3RvcFxcXFxncm93eW91cm5lZWRcXFxcdml0ZS5jb25maWcudHNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL0d5bWl4L0Rlc2t0b3AvZ3Jvd3lvdXJuZWVkL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHRhaWx3aW5kY3NzIGZyb20gXCJAdGFpbHdpbmRjc3Mvdml0ZVwiO1xuaW1wb3J0IHJlYWN0IGZyb20gXCJAdml0ZWpzL3BsdWdpbi1yZWFjdFwiO1xuaW1wb3J0IHsgZGVmaW5lQ29uZmlnIH0gZnJvbSBcInZpdGVcIjtcblxuZXhwb3J0IGRlZmF1bHQgZGVmaW5lQ29uZmlnKHtcbiAgcGx1Z2luczogW3JlYWN0KCksIHRhaWx3aW5kY3NzKCldLFxuICBidWlsZDoge1xuICAgIHJvbGx1cE9wdGlvbnM6IHtcbiAgICAgIG91dHB1dDoge1xuICAgICAgICBtYW51YWxDaHVua3MoaWQpIHtcbiAgICAgICAgICBpZiAoaWQuaW5jbHVkZXMoXCJub2RlX21vZHVsZXNcIikpIHtcbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJyZWNoYXJ0c1wiKSB8fFxuICAgICAgICAgICAgICBpZC5pbmNsdWRlcyhcImQzLVwiKSB8fFxuICAgICAgICAgICAgICBpZC5pbmNsdWRlcyhcInZpY3RvcnlcIilcbiAgICAgICAgICAgICkge1xuICAgICAgICAgICAgICByZXR1cm4gXCJjaGFydHNcIjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChpZC5pbmNsdWRlcyhcImkxOG5leHRcIikgfHwgaWQuaW5jbHVkZXMoXCJyZWFjdC1pMThuZXh0XCIpKSB7XG4gICAgICAgICAgICAgIHJldHVybiBcImkxOG5cIjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJyZWFjdC1kb21cIikgfHxcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJyZWFjdC1yb3V0ZXJcIikgfHxcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJAdGFuc3RhY2svcmVhY3QtcXVlcnlcIikgfHxcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJyZWFjdC1ob29rLWZvcm1cIikgfHxcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJAaG9va2Zvcm1cIikgfHxcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJyZWFjdC1ob3QtdG9hc3RcIikgfHxcbiAgICAgICAgICAgICAgaWQuaW5jbHVkZXMoXCJheGlvc1wiKVxuICAgICAgICAgICAgKSB7XG4gICAgICAgICAgICAgIHJldHVybiBcInZlbmRvclwiO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGlkLmluY2x1ZGVzKFwibHVjaWRlLXJlYWN0XCIpKSB7XG4gICAgICAgICAgICAgIHJldHVybiBcImljb25zXCI7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgfSxcbiAgICB9LFxuICB9LFxufSk7XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQXFTLE9BQU8saUJBQWlCO0FBQzdULE9BQU8sV0FBVztBQUNsQixTQUFTLG9CQUFvQjtBQUU3QixJQUFPLHNCQUFRLGFBQWE7QUFBQSxFQUMxQixTQUFTLENBQUMsTUFBTSxHQUFHLFlBQVksQ0FBQztBQUFBLEVBQ2hDLE9BQU87QUFBQSxJQUNMLGVBQWU7QUFBQSxNQUNiLFFBQVE7QUFBQSxRQUNOLGFBQWEsSUFBSTtBQUNmLGNBQUksR0FBRyxTQUFTLGNBQWMsR0FBRztBQUMvQixnQkFDRSxHQUFHLFNBQVMsVUFBVSxLQUN0QixHQUFHLFNBQVMsS0FBSyxLQUNqQixHQUFHLFNBQVMsU0FBUyxHQUNyQjtBQUNBLHFCQUFPO0FBQUEsWUFDVDtBQUNBLGdCQUFJLEdBQUcsU0FBUyxTQUFTLEtBQUssR0FBRyxTQUFTLGVBQWUsR0FBRztBQUMxRCxxQkFBTztBQUFBLFlBQ1Q7QUFDQSxnQkFDRSxHQUFHLFNBQVMsV0FBVyxLQUN2QixHQUFHLFNBQVMsY0FBYyxLQUMxQixHQUFHLFNBQVMsdUJBQXVCLEtBQ25DLEdBQUcsU0FBUyxpQkFBaUIsS0FDN0IsR0FBRyxTQUFTLFdBQVcsS0FDdkIsR0FBRyxTQUFTLGlCQUFpQixLQUM3QixHQUFHLFNBQVMsT0FBTyxHQUNuQjtBQUNBLHFCQUFPO0FBQUEsWUFDVDtBQUNBLGdCQUFJLEdBQUcsU0FBUyxjQUFjLEdBQUc7QUFDL0IscUJBQU87QUFBQSxZQUNUO0FBQUEsVUFDRjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFDRixDQUFDOyIsCiAgIm5hbWVzIjogW10KfQo=
