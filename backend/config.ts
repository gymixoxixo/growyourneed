import dotenv from "dotenv";

dotenv.config();

const isProduction = process.env.NODE_ENV === "production";
const parseCorsOriginList = (value?: string | null) =>
  value
    ? [
        ...new Set(
          value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        ),
      ]
    : [];
const parseBooleanEnv = (value?: string | null) => value?.trim().toLowerCase() === "true";
const parsePositiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const readFirstEnv = (...keys: string[]) =>
  keys.find((key) => {
    const value = process.env[key];
    return typeof value === "string" && value.trim().length > 0;
  });
const readEnvValue = (...keys: string[]) => {
  const matchedKey = readFirstEnv(...keys);
  return matchedKey ? (process.env[matchedKey] ?? "") : "";
};
const parseBooleanEnvWithAliases = (...keys: string[]) => {
  const matchedKey = readFirstEnv(...keys);
  return parseBooleanEnv(matchedKey ? process.env[matchedKey] : undefined);
};
const parsePositiveIntWithAliases = (keys: string[], fallback: number) => {
  const matchedKey = readFirstEnv(...keys);
  return parsePositiveInt(matchedKey ? process.env[matchedKey] : undefined, fallback);
};
const buildFooterProviderConfig = (sharedPrefix: string, legacyPrefix?: string) => ({
  enabled: parseBooleanEnvWithAliases(
    `${sharedPrefix}_ENABLED`,
    ...(legacyPrefix ? [`${legacyPrefix}_ENABLED`] : []),
  ),
  url: readEnvValue(
    `${sharedPrefix}_PROVIDER_URL`,
    ...(legacyPrefix ? [`${legacyPrefix}_PROVIDER_URL`] : []),
  ),
  token: readEnvValue(
    `${sharedPrefix}_PROVIDER_TOKEN`,
    ...(legacyPrefix ? [`${legacyPrefix}_PROVIDER_TOKEN`] : []),
  ),
  timeoutMs: parsePositiveIntWithAliases(
    [
      `${sharedPrefix}_PROVIDER_TIMEOUT_MS`,
      ...(legacyPrefix ? [`${legacyPrefix}_PROVIDER_TIMEOUT_MS`] : []),
    ],
    8000,
  ),
});
const defaultSessionSecret = "session-secret-change-in-production";
const defaultRedisUrl = "redis://localhost:6379";
const sessionSecret = process.env.SESSION_SECRET || defaultSessionSecret;
const redisUrl = process.env.REDIS_URL || defaultRedisUrl;
const storageDriver = process.env.STORAGE_DRIVER || "local";
const sentryDsn = process.env.SENTRY_DSN || "";
const livekitUrl = process.env.LIVEKIT_URL || "";
const livekitApiKey = process.env.LIVEKIT_API_KEY || "";
const livekitApiSecret = process.env.LIVEKIT_API_SECRET || "";
const corsOrigins = parseCorsOriginList(process.env.CORS_ORIGIN);
const paypalEnvironment =
  process.env.PAYPAL_ENVIRONMENT === "live" || process.env.PAYPAL_ENVIRONMENT === "sandbox"
    ? process.env.PAYPAL_ENVIRONMENT
    : "sandbox";
const stripeAchEnabled = parseBooleanEnv(process.env.STRIPE_ACH_ENABLED);
const footerAppProviders = {
  media: buildFooterProviderConfig("FOOTER_MEDIA", "INDIVIDUAL_MEDIA"),
  studio: buildFooterProviderConfig("FOOTER_STUDIO", "INDIVIDUAL_STUDIO"),
  market: buildFooterProviderConfig("FOOTER_MARKET", "INDIVIDUAL_MARKET"),
  food: buildFooterProviderConfig("FOOTER_FOOD", "INDIVIDUAL_FOOD"),
  booking: buildFooterProviderConfig("FOOTER_BOOKING", "INDIVIDUAL_BOOKING"),
  wallet: buildFooterProviderConfig("FOOTER_WALLET", "INDIVIDUAL_WALLET"),
  religion: buildFooterProviderConfig("FOOTER_RELIGION", "INDIVIDUAL_RELIGION"),
  sport: buildFooterProviderConfig("FOOTER_SPORT", "INDIVIDUAL_SPORT"),
};

// Fail fast in production if critical secrets are missing or default
const jwtSecret = process.env.JWT_SECRET || "super-secret-key-unsafe";
if (jwtSecret === "super-secret-key-unsafe") {
  if (process.env.NODE_ENV === "production") {
    throw new Error("FATAL: JWT_SECRET must be set to a secure value in production.");
  } else {
    // eslint-disable-next-line no-console
    console.warn(
      "WARNING: JWT_SECRET is using the default unsafe value. Set JWT_SECRET in your .env file before deploying.",
    );
  }
}

if (isProduction) {
  const productionErrors: string[] = [];

  if ((process.env.DB_CLIENT || "sqlite3") !== "pg") {
    productionErrors.push("DB_CLIENT must be set to 'pg' in production.");
  }

  if (!process.env.PG_CONNECTION_STRING) {
    productionErrors.push("PG_CONNECTION_STRING must be set in production.");
  }

  if (!process.env.REDIS_URL || redisUrl === defaultRedisUrl) {
    productionErrors.push("REDIS_URL must point to the production Redis cluster.");
  }

  if (sessionSecret === defaultSessionSecret) {
    productionErrors.push(
      "SESSION_SECRET must be set to a secure non-default value in production.",
    );
  }

  // Enforce strong JWT secret in production
  if (jwtSecret.length < 32) {
    productionErrors.push("JWT_SECRET must be at least 32 characters long in production.");
  }

  if (storageDriver !== "s3") {
    productionErrors.push("STORAGE_DRIVER must be 's3' in production to avoid local-disk uploads.");
  }

  if (
    storageDriver === "s3" &&
    !(
      process.env.AWS_S3_BUCKET &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
    )
  ) {
    productionErrors.push(
      "AWS_S3_BUCKET, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY are required for production object storage.",
    );
  }

  if (!process.env.SMTP_HOST) {
    productionErrors.push("SMTP_HOST must be configured in production.");
  }

  if (!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PUBLISHABLE_KEY)) {
    productionErrors.push(
      "STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY are required for Stripe card payments in production.",
    );
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    productionErrors.push("STRIPE_WEBHOOK_SECRET is required for Stripe webhook processing.");
  }

  if (!stripeAchEnabled) {
    productionErrors.push("STRIPE_ACH_ENABLED=true is required for ACH payment support.");
  }

  if (!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET)) {
    productionErrors.push(
      "PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET are required for PayPal payments in production.",
    );
  }

  if (!process.env.PAYPAL_WEBHOOK_ID) {
    productionErrors.push("PAYPAL_WEBHOOK_ID is required for PayPal webhook verification.");
  }

  if (!sentryDsn) {
    productionErrors.push("SENTRY_DSN must be configured in production.");
  }

  if (!(livekitUrl && livekitApiKey && livekitApiSecret)) {
    productionErrors.push(
      "LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET are required in production.",
    );
  }

  for (const [appId, providerConfig] of Object.entries(footerAppProviders)) {
    if (providerConfig.enabled && !providerConfig.url) {
      productionErrors.push(
        `FOOTER_${appId.toUpperCase()}_PROVIDER_URL must be set when FOOTER_${appId.toUpperCase()}_ENABLED=true.`,
      );
    }
  }

  // If AI provider is set to Gemini, require a Gemini API key in production
  const aiProviderEnv = (process.env.AI_PROVIDER || "ollama").toLowerCase();
  if (aiProviderEnv === "gemini" && !(process.env.GEMINI_API_KEY || "")) {
    productionErrors.push("GEMINI_API_KEY is required when AI_PROVIDER=gemini in production.");
  }

  if (productionErrors.length > 0) {
    throw new Error(`FATAL production configuration error(s): ${productionErrors.join(" ")}`);
  }
}

const config = {
  env: process.env.NODE_ENV || "development",
  isProduction,
  port: parseInt(process.env.PORT || "5000", 10),

  // Auth
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",

  // CORS — production stays explicit; development gets a localhost/127.0.0.1 fallback in the matcher
  corsOrigins,

  // Seeding — only seed demo accounts when explicitly enabled or in non-production
  seedDemoAccounts: process.env.SEED_DEMO_ACCOUNTS === "true" || !isProduction,

  // Database
  dbPath: process.env.DB_PATH || null, // null = use cwd default
  dbClient: process.env.DB_CLIENT || "sqlite3",
  pgConnectionString: process.env.PG_CONNECTION_STRING,

  // AI
  aiProvider: (process.env.AI_PROVIDER || "ollama") as "gemini" | "ollama",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL || "llama3",

  // Rate limits
  apiRateLimit: parseInt(process.env.API_RATE_LIMIT || "1500", 10),
  authRateLimit: parseInt(process.env.AUTH_RATE_LIMIT || "20", 10),
  disableRateLimits: process.env.DISABLE_RATE_LIMITS === "true",

  // File uploads
  maxUploadSize: parseInt(process.env.MAX_UPLOAD_SIZE || String(10 * 1024 * 1024), 10), // 10MB

  // Email / SMTP
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: parseInt(process.env.SMTP_PORT || "587", 10),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  fromEmail: process.env.FROM_EMAIL || "noreply@school.edu",
  // Local development uses the backend-served app on :5000.
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5000",

  // OAuth2 / SSO
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  microsoftClientId: process.env.MICROSOFT_CLIENT_ID || "",
  microsoftClientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
  oauthRedirectBase: process.env.OAUTH_REDIRECT_BASE || "http://localhost:5000",
  sessionSecret,

  // Stripe billing
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  stripeAchEnabled,
  stripeBillingPortalEnabled: process.env.STRIPE_BILLING_PORTAL_ENABLED !== "false",
  paypalClientId: process.env.PAYPAL_CLIENT_ID || "",
  paypalClientSecret: process.env.PAYPAL_CLIENT_SECRET || "",
  paypalWebhookId: process.env.PAYPAL_WEBHOOK_ID || "",
  paypalEnvironment,

  // SMS / Twilio
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || "",
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || "",

  // Redis
  redisUrl,

  // Observability / storage
  storageDriver,
  sentryDsn,

  // Realtime calling / first-party analytics
  livekitUrl,
  livekitApiKey,
  livekitApiSecret,
  footerAppProviders,
  analyticsRetentionDays: parseInt(process.env.ANALYTICS_RETENTION_DAYS || "365", 10),
};

export default config;
