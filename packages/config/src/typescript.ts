export const baseTypeScriptCompilerOptions = {
  composite: true,
  declaration: true,
  incremental: true,
  isolatedModules: true,
  module: "ESNext",
  moduleResolution: "bundler",
  skipLibCheck: true,
  strict: true,
  target: "ES2022",
} as const;
