/** @type {import("dependency-cruiser").IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-deprecated-core",
      severity: "error",
      from: {},
      to: {
        dependencyTypes: ["core"],
        path: "^(domain|punycode|sys)$",
      },
    },
    {
      name: "no-web-to-backend",
      severity: "error",
      from: { path: "^apps/web/src" },
      to: { path: "^backend" },
    },
    {
      name: "no-packages-to-apps-or-backend",
      severity: "error",
      from: { path: "^packages" },
      to: { path: "^(apps|backend)" },
    },
    {
      name: "no-shared-to-apps-or-backend",
      severity: "error",
      from: { path: "^shared" },
      to: { path: "^(apps|backend)" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: {
      path: "(^|/)(node_modules|dist|build|coverage|playwright-report|test-results|\\.lighthouseci|mobile|uploads)(/|$)",
    },
    enhancedResolveOptions: {
      conditionNames: ["import", "require", "node", "default"],
      extensions: [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json"],
    },
    reporterOptions: {
      dot: {
        collapsePattern: "node_modules/[^/]+",
      },
    },
    tsPreCompilationDeps: true,
  },
};
