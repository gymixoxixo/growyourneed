module.exports = {
  ci: {
    collect: {
      numberOfRuns: 1,
      settings: {
        chromeFlags: "--headless=new --no-sandbox",
        preset: "desktop",
      },
      startServerCommand: "pnpm run e2e:webserver",
      startServerReadyPattern: "EDUFLOW_PREVIEW_READY",
      startServerReadyTimeout: 120000,
      url: ["http://127.0.0.1:4173/login"],
    },
    assert: {
      assertions: {
        "categories:accessibility": ["warn", { minScore: 0.85 }],
        "categories:best-practices": ["warn", { minScore: 0.8 }],
        "categories:performance": ["warn", { minScore: 0.5 }],
        "categories:seo": ["warn", { minScore: 0.8 }],
      },
    },
    upload: {
      outputDir: ".lighthouseci",
      target: "filesystem",
    },
  },
};
