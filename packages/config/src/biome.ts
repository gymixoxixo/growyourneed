export const biomeFormatterConfig = {
  enabled: true,
  formatWithErrors: false,
  indentStyle: "space",
  indentWidth: 2,
  lineEnding: "lf",
  lineWidth: 100,
} as const;

export const biomeLinterConfig = {
  enabled: true,
  rules: {
    recommended: true,
  },
} as const;
