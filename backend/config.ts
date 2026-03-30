import dotenv from "dotenv";
dotenv.config();

const isProduction = process.env.NODE_ENV === "production";

// Fail fast in production if critical secrets are missing or default
const jwtSecret = process.env.JWT_SECRET || "super-secret-key-unsafe";
if (jwtSecret === "super-secret-key-unsafe") {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: JWT_SECRET must be set to a secure value in production.",
    );
  } else {
    // eslint-disable-next-line no-console
    console.warn(
      "WARNING: JWT_SECRET is using the default unsafe value. Set JWT_SECRET in your .env file before deploying.",
    );
  }
}

const config = {
  env: process.env.NODE_ENV || "development",
  isProduction,
  port: parseInt(process.env.PORT || "5000", 10),

  // Auth
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",

  // CORS — must be explicitly set in production; '*' is never used in production
  corsOrigin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN
    : isProduction
      ? false // reject all cross-origin if not configured — fail safe
      : true, // allow all in dev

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

  // File uploads
  maxUploadSize: parseInt(
    process.env.MAX_UPLOAD_SIZE || String(10 * 1024 * 1024),
    10,
  ), // 10MB

  // Email / SMTP
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: parseInt(process.env.SMTP_PORT || "587", 10),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  fromEmail: process.env.FROM_EMAIL || "noreply@school.edu",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3000",

  // Socket.io
  socketCorsOrigin: process.env.CORS_ORIGIN || (isProduction ? "" : "*"),

  // OAuth2 / SSO
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  microsoftClientId: process.env.MICROSOFT_CLIENT_ID || "",
  microsoftClientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
  oauthRedirectBase: process.env.OAUTH_REDIRECT_BASE || "http://localhost:5000",
  sessionSecret:
    process.env.SESSION_SECRET || "session-secret-change-in-production",

  // Stripe billing
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  stripePublishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
  stripeBillingPortalEnabled:
    process.env.STRIPE_BILLING_PORTAL_ENABLED !== "false",

  // SMS / Twilio
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || "",
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || "",

  // Redis
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
};

export default config;
