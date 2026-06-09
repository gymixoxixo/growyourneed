import crypto from "node:crypto";
import nodemailer from "nodemailer";
import type {
  ProviderIntegrationHealthResult,
  ProviderIntegrationKey,
  ProviderIntegrationState,
  ProviderIntegrationSummary,
  ProviderReadinessReport,
  ProviderReadinessService,
} from "../../../shared/provider";
import config from "../../config";
import { qGet } from "../../db-query";
import redisClient, { redisAvailable } from "../../redis";
import { deleteFile, uploadFile } from "../../utils/storage";

const STORAGE_DRIVER = process.env.STORAGE_DRIVER || "local";
const SENTRY_DSN = process.env.SENTRY_DSN || "";

const nowIso = () => new Date().toISOString();

const smtpTransport = nodemailer.createTransport({
  host: config.smtpHost,
  port: config.smtpPort,
  secure: config.smtpPort === 465,
  auth: config.smtpUser ? { user: config.smtpUser, pass: config.smtpPass } : undefined,
});

type HealthDetails = Record<string, string | number | boolean | null>;
type NumericHealthValue = string | number | null;

interface DatabaseProbeRow {
  ok: NumericHealthValue;
}

interface AnalyticsProbeRow {
  total: NumericHealthValue;
}

interface WebhookProbeRow {
  total_webhooks: NumericHealthValue;
  active_webhooks: NumericHealthValue;
}

interface IntegrationProbeResult {
  state: ProviderIntegrationState;
  summary: string;
  check_mode: "live" | "configuration";
  configured: boolean;
  masked_value: string;
  details: HealthDetails;
}

const integrationLabels: Record<ProviderIntegrationKey, string> = {
  jwt: "JWT Auth",
  database: "Primary Database",
  redis: "Redis Fanout",
  storage: "Object Storage",
  smtp: "SMTP Mail",
  stripe: "Stripe Billing",
  livekit: "LiveKit Calls",
  analytics: "First-Party Analytics",
  google_oauth: "Google OAuth",
  microsoft_oauth: "Microsoft OAuth",
  gemini: "Gemini AI",
  ollama: "Ollama AI",
  sentry: "Sentry",
  webhooks: "Outbound Webhooks",
};

const buildSummary = (
  key: ProviderIntegrationKey,
  probe: IntegrationProbeResult,
): ProviderIntegrationSummary => ({
  key,
  label: integrationLabels[key],
  configured: probe.configured,
  masked_value: probe.masked_value,
  state: probe.state,
  check_mode: probe.check_mode,
  summary: probe.summary,
  action_label:
    probe.check_mode === "live" ? "Run test" : probe.configured ? undefined : "Review config",
});

const toHealthNumber = (value: NumericHealthValue | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatUtcSqlTimestamp = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

const getThirtyDayWindowStart = () =>
  formatUtcSqlTimestamp(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));

const isDatabaseConfigured = () =>
  config.dbClient === "pg" ? Boolean(config.pgConnectionString) : config.dbClient === "sqlite3";

const getDatabaseProbeState = (connected: boolean): ProviderIntegrationState => {
  if (!connected) {
    return "error";
  }

  return config.isProduction && config.dbClient !== "pg" ? "degraded" : "healthy";
};

const getDatabaseProbeSummary = (state: ProviderIntegrationState): string => {
  if (state === "healthy") {
    return `${config.dbClient === "pg" ? "PostgreSQL" : "SQLite"} query path is healthy`;
  }

  return config.isProduction && config.dbClient !== "pg"
    ? "Production should use PostgreSQL instead of SQLite fallback"
    : "Database query failed";
};

const getDatabaseMaskedValue = () =>
  config.dbClient === "pg" ? "PostgreSQL configured" : "SQLite local fallback";

const probeDatabase = async (): Promise<IntegrationProbeResult> => {
  try {
    const row = await qGet<DatabaseProbeRow>("SELECT 1 as ok");
    const connected = toHealthNumber(row?.ok) === 1;
    const state = getDatabaseProbeState(connected);

    return {
      state,
      configured: isDatabaseConfigured(),
      check_mode: "live",
      masked_value: getDatabaseMaskedValue(),
      summary: getDatabaseProbeSummary(state),
      details: {
        driver: config.dbClient,
        connected,
        production_ready: config.dbClient === "pg",
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: isDatabaseConfigured(),
      check_mode: "live",
      masked_value: getDatabaseMaskedValue(),
      summary: error instanceof Error ? error.message : "Database health check failed",
      details: {
        driver: config.dbClient,
        connected: false,
        production_ready: false,
      },
    };
  }
};

const probeRedisSync = (): IntegrationProbeResult => {
  const configured = Boolean(process.env.REDIS_URL);
  return {
    state: redisAvailable ? "healthy" : config.isProduction ? "degraded" : "missing",
    configured,
    check_mode: "live",
    masked_value: configured ? "redis://***" : "Default local Redis URL",
    summary: redisAvailable
      ? "Redis is available for queues, sessions, and fanout"
      : config.isProduction
        ? "Redis is unavailable, so production fanout is degraded"
        : "Redis is optional in development and is currently unavailable",
    details: {
      connected: redisAvailable,
      explicit_env: configured,
    },
  };
};

const probeStorageSync = (): IntegrationProbeResult => {
  const configured =
    STORAGE_DRIVER === "s3"
      ? Boolean(
          process.env.AWS_S3_BUCKET &&
            process.env.AWS_ACCESS_KEY_ID &&
            process.env.AWS_SECRET_ACCESS_KEY,
        )
      : true;
  const productionReady = STORAGE_DRIVER !== "local";

  return {
    state: configured
      ? config.isProduction && !productionReady
        ? "degraded"
        : "healthy"
      : "missing",
    configured,
    check_mode: "configuration",
    masked_value:
      STORAGE_DRIVER === "s3" ? process.env.AWS_S3_BUCKET || "S3 bucket missing" : "Local uploads/",
    summary:
      STORAGE_DRIVER === "s3"
        ? configured
          ? "S3-compatible object storage is configured"
          : "S3 object storage variables are missing"
        : "Local disk storage is active",
    details: {
      driver: STORAGE_DRIVER,
      production_ready: productionReady,
    },
  };
};

const probeSmtpSync = (): IntegrationProbeResult => {
  const configured = Boolean(config.smtpHost);
  return {
    state: configured ? "healthy" : "missing",
    configured,
    check_mode: "configuration",
    masked_value: configured ? `${config.smtpHost}:${config.smtpPort}` : "Not configured",
    summary: configured ? "SMTP credentials are configured" : "SMTP is not configured",
    details: {
      configured,
      port: config.smtpPort,
    },
  };
};

const probeStripeSync = (): IntegrationProbeResult => {
  const configured = Boolean(
    config.stripeSecretKey && config.stripePublishableKey && config.stripeWebhookSecret,
  );

  return {
    state: configured ? "healthy" : "missing",
    configured,
    check_mode: "configuration",
    masked_value: config.stripeSecretKey
      ? `sk_live_...${config.stripeSecretKey.slice(-4)}`
      : "Not configured",
    summary: configured
      ? "Stripe API and webhook secrets are configured"
      : "Stripe API or webhook secrets are missing",
    details: {
      secret_key: Boolean(config.stripeSecretKey),
      publishable_key: Boolean(config.stripePublishableKey),
      webhook_secret: Boolean(config.stripeWebhookSecret),
    },
  };
};

const probeLiveKitSync = (): IntegrationProbeResult => {
  const configured = Boolean(config.livekitUrl && config.livekitApiKey && config.livekitApiSecret);

  return {
    state: configured ? "healthy" : "missing",
    configured,
    check_mode: "configuration",
    masked_value: configured ? config.livekitUrl : "Not configured",
    summary: configured
      ? "LiveKit call credentials are configured"
      : "LiveKit credentials are missing",
    details: {
      configured,
      url: config.livekitUrl || null,
    },
  };
};

const probeAnalytics = async (): Promise<IntegrationProbeResult> => {
  try {
    const row = await qGet<AnalyticsProbeRow>(
      `SELECT COUNT(*) as total
       FROM analytics_events
       WHERE created_at >= ?`,
      [getThirtyDayWindowStart()],
    );

    return {
      state: "healthy",
      configured: true,
      check_mode: "live",
      masked_value: "First-party ingestion active",
      summary: "Analytics events can be queried from the primary database",
      details: {
        last_30_days_events: toHealthNumber(row?.total),
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: true,
      check_mode: "live",
      masked_value: "First-party ingestion active",
      summary: error instanceof Error ? error.message : "Analytics query failed",
      details: {
        last_30_days_events: 0,
      },
    };
  }
};

const probeOauthSync = (key: "google_oauth" | "microsoft_oauth"): IntegrationProbeResult => {
  const configured =
    key === "google_oauth"
      ? Boolean(config.googleClientId && config.googleClientSecret)
      : Boolean(config.microsoftClientId && config.microsoftClientSecret);
  const clientId = key === "google_oauth" ? config.googleClientId : config.microsoftClientId;

  return {
    state: configured ? "healthy" : "missing",
    configured,
    check_mode: "configuration",
    masked_value: clientId ? `${clientId.slice(0, 8)}...` : "Not configured",
    summary: configured ? "OAuth credentials are configured" : "OAuth credentials are missing",
    details: {
      configured,
    },
  };
};

const probeAiSync = (key: "gemini" | "ollama"): IntegrationProbeResult => {
  const configured =
    key === "gemini" ? Boolean(config.geminiApiKey) : Boolean(config.ollamaBaseUrl);
  const maskedValue =
    key === "gemini"
      ? config.geminiApiKey
        ? `${config.geminiApiKey.slice(0, 6)}...`
        : "Not configured"
      : config.ollamaBaseUrl || "Not configured";

  return {
    state: configured ? "healthy" : "missing",
    configured,
    check_mode: "configuration",
    masked_value: maskedValue,
    summary: configured ? "AI runtime is configured" : "AI runtime is not configured",
    details: {
      configured,
    },
  };
};

const probeJwtSync = (): IntegrationProbeResult => ({
  state: "healthy",
  configured: true,
  check_mode: "configuration",
  masked_value: "Runtime secret loaded",
  summary: "JWT signing secret is loaded",
  details: {
    configured: true,
  },
});

const probeSentrySync = (): IntegrationProbeResult => ({
  state: SENTRY_DSN ? "healthy" : "missing",
  configured: Boolean(SENTRY_DSN),
  check_mode: "configuration",
  masked_value: SENTRY_DSN ? "DSN configured" : "Not configured",
  summary: SENTRY_DSN ? "Sentry DSN is configured" : "Sentry DSN is missing",
  details: {
    configured: Boolean(SENTRY_DSN),
  },
});

const probeWebhooks = async (): Promise<IntegrationProbeResult> => {
  const row = await qGet<WebhookProbeRow>(
    `SELECT
       COUNT(*) as total_webhooks,
       COALESCE(SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END), 0) as active_webhooks
     FROM webhooks`,
  );

  const total = toHealthNumber(row?.total_webhooks);
  const active = toHealthNumber(row?.active_webhooks);

  return {
    state: total > 0 ? "healthy" : "missing",
    configured: total > 0,
    check_mode: "configuration",
    masked_value: total > 0 ? `${active}/${total} active` : "No webhooks",
    summary: total > 0 ? "Outbound webhooks are configured" : "No outbound webhooks are configured",
    details: {
      total_webhooks: total,
      active_webhooks: active,
    },
  };
};

const summarizeIntegration = async (
  key: ProviderIntegrationKey,
): Promise<ProviderIntegrationSummary> => {
  switch (key) {
    case "database":
      return buildSummary(key, await probeDatabase());
    case "redis":
      return buildSummary(key, probeRedisSync());
    case "storage":
      return buildSummary(key, probeStorageSync());
    case "smtp":
      return buildSummary(key, probeSmtpSync());
    case "stripe":
      return buildSummary(key, probeStripeSync());
    case "livekit":
      return buildSummary(key, probeLiveKitSync());
    case "analytics":
      return buildSummary(key, await probeAnalytics());
    case "google_oauth":
    case "microsoft_oauth":
      return buildSummary(key, probeOauthSync(key));
    case "gemini":
    case "ollama":
      return buildSummary(key, probeAiSync(key));
    case "jwt":
      return buildSummary(key, probeJwtSync());
    case "sentry":
      return buildSummary(key, probeSentrySync());
    case "webhooks":
      return buildSummary(key, await probeWebhooks());
  }
};

export const getProviderIntegrationSummaries = async (): Promise<ProviderIntegrationSummary[]> =>
  Promise.all(
    [
      "jwt",
      "database",
      "redis",
      "storage",
      "smtp",
      "stripe",
      "livekit",
      "analytics",
      "google_oauth",
      "microsoft_oauth",
      "gemini",
      "ollama",
      "sentry",
      "webhooks",
    ].map((key) => summarizeIntegration(key as ProviderIntegrationKey)),
  );

export const getProviderReadinessSnapshot = async (): Promise<ProviderReadinessReport> => {
  const services: ProviderReadinessService[] = (
    await Promise.all([
      summarizeIntegration("database"),
      summarizeIntegration("redis"),
      summarizeIntegration("storage"),
      summarizeIntegration("smtp"),
      summarizeIntegration("stripe"),
      summarizeIntegration("livekit"),
      summarizeIntegration("analytics"),
      summarizeIntegration("sentry"),
    ])
  )
    .concat([
      {
        key: "workers",
        label: "Background Workers",
        configured: redisAvailable,
        masked_value: redisAvailable ? "Redis fanout active" : "Single-process fallback",
        check_mode: "live",
        required_in_production: true,
        state: redisAvailable ? "healthy" : config.isProduction ? "degraded" : "missing",
        summary: redisAvailable
          ? "BullMQ workers can fan out across nodes"
          : "Workers are limited to a single-process runtime without Redis",
      },
    ])
    .map((service) => ({
      ...service,
      required_in_production:
        service.key === "workers" ? true : service.key !== "jwt" && service.key !== "webhooks",
    }));

  const blockers = services
    .filter(
      (service) =>
        config.isProduction && service.required_in_production && service.state !== "healthy",
    )
    .map((service) => `${service.label}: ${service.summary}`);

  const warnings = services
    .filter(
      (service) => !config.isProduction && service.state !== "healthy" && service.key !== "jwt",
    )
    .map((service) => `${service.label}: ${service.summary}`);

  return {
    status: blockers.length === 0 ? "ready" : "degraded",
    environment: config.env,
    generated_at: nowIso(),
    services,
    blockers,
    warnings,
  };
};

const integrationHealthKeys: ProviderIntegrationKey[] = [
  "jwt",
  "database",
  "redis",
  "storage",
  "smtp",
  "stripe",
  "livekit",
  "analytics",
  "google_oauth",
  "microsoft_oauth",
  "gemini",
  "ollama",
  "sentry",
  "webhooks",
];

const toHealthResult = (
  key: ProviderIntegrationKey,
  probe: IntegrationProbeResult,
): ProviderIntegrationHealthResult => ({
  ...buildSummary(key, probe),
  tested_at: nowIso(),
  details: probe.details,
});

const testRedis = async (): Promise<IntegrationProbeResult> => {
  try {
    const response = await redisClient.ping();
    return {
      state: response === "PONG" ? "healthy" : "error",
      configured: Boolean(process.env.REDIS_URL),
      check_mode: "live",
      masked_value: process.env.REDIS_URL ? "redis://***" : "Default local Redis URL",
      summary:
        response === "PONG" ? "Redis ping succeeded" : `Unexpected Redis response: ${response}`,
      details: {
        connected: response === "PONG",
        response,
      },
    };
  } catch (error) {
    return {
      state: config.isProduction ? "error" : "missing",
      configured: Boolean(process.env.REDIS_URL),
      check_mode: "live",
      masked_value: process.env.REDIS_URL ? "redis://***" : "Default local Redis URL",
      summary: error instanceof Error ? error.message : "Redis ping failed",
      details: {
        connected: false,
      },
    };
  }
};

const testSmtp = async (): Promise<IntegrationProbeResult> => {
  if (!config.smtpHost) {
    return {
      state: "missing",
      configured: false,
      check_mode: "live",
      masked_value: "Not configured",
      summary: "SMTP is not configured",
      details: {
        configured: false,
      },
    };
  }

  try {
    await smtpTransport.verify();
    return {
      state: "healthy",
      configured: true,
      check_mode: "live",
      masked_value: `${config.smtpHost}:${config.smtpPort}`,
      summary: "SMTP verification succeeded",
      details: {
        host: config.smtpHost,
        port: config.smtpPort,
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: true,
      check_mode: "live",
      masked_value: `${config.smtpHost}:${config.smtpPort}`,
      summary: error instanceof Error ? error.message : "SMTP verification failed",
      details: {
        host: config.smtpHost,
        port: config.smtpPort,
      },
    };
  }
};

const testStorage = async (): Promise<IntegrationProbeResult> => {
  const probeKey = `health/provider-${crypto.randomUUID()}.txt`;
  try {
    const stored = await uploadFile({
      key: probeKey,
      data: Buffer.from("provider-health-check", "utf8"),
      mimeType: "text/plain",
      size: 21,
    });
    await deleteFile(stored.key);

    return {
      state: config.isProduction && STORAGE_DRIVER === "local" ? "degraded" : "healthy",
      configured: STORAGE_DRIVER === "s3" ? Boolean(process.env.AWS_S3_BUCKET) : true,
      check_mode: "live",
      masked_value: STORAGE_DRIVER === "s3" ? process.env.AWS_S3_BUCKET || "S3" : "Local uploads/",
      summary:
        STORAGE_DRIVER === "s3"
          ? "Object storage write/delete probe succeeded"
          : "Local storage write/delete probe succeeded",
      details: {
        driver: STORAGE_DRIVER,
        deleted: true,
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: STORAGE_DRIVER === "s3" ? Boolean(process.env.AWS_S3_BUCKET) : true,
      check_mode: "live",
      masked_value: STORAGE_DRIVER === "s3" ? process.env.AWS_S3_BUCKET || "S3" : "Local uploads/",
      summary: error instanceof Error ? error.message : "Storage probe failed",
      details: {
        driver: STORAGE_DRIVER,
        deleted: false,
      },
    };
  }
};

const testStripe = async (): Promise<IntegrationProbeResult> => {
  if (!config.stripeSecretKey) {
    return {
      state: "missing",
      configured: false,
      check_mode: "live",
      masked_value: "Not configured",
      summary: "Stripe secret key is not configured",
      details: {
        configured: false,
      },
    };
  }

  try {
    const response = await fetch("https://api.stripe.com/v1/account", {
      headers: {
        Authorization: `Bearer ${config.stripeSecretKey}`,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      return {
        state: "error",
        configured: true,
        check_mode: "live",
        masked_value: `sk_live_...${config.stripeSecretKey.slice(-4)}`,
        summary: `Stripe API probe failed with ${response.status}`,
        details: {
          status: response.status,
          body: text.slice(0, 180),
        },
      };
    }

    const body = (await response.json()) as {
      id?: string;
      business_profile?: { name?: string | null };
    };

    return {
      state: "healthy",
      configured: true,
      check_mode: "live",
      masked_value: `sk_live_...${config.stripeSecretKey.slice(-4)}`,
      summary: "Stripe API probe succeeded",
      details: {
        account_id: body.id ?? null,
        business_name: body.business_profile?.name ?? null,
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: true,
      check_mode: "live",
      masked_value: `sk_live_...${config.stripeSecretKey.slice(-4)}`,
      summary: error instanceof Error ? error.message : "Stripe probe failed",
      details: {
        configured: true,
      },
    };
  }
};

const testLiveKit = async (): Promise<IntegrationProbeResult> => probeLiveKitSync();
const testAnalytics = async (): Promise<IntegrationProbeResult> => probeAnalytics();

const testGemini = async (): Promise<IntegrationProbeResult> => {
  if (!config.geminiApiKey) {
    return {
      state: "missing",
      configured: false,
      check_mode: "live",
      masked_value: "Not configured",
      summary: "Gemini API key is not configured",
      details: {
        configured: false,
      },
    };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(config.geminiApiKey)}`,
    );
    return {
      state: response.ok ? "healthy" : "error",
      configured: true,
      check_mode: "live",
      masked_value: `${config.geminiApiKey.slice(0, 6)}...`,
      summary: response.ok
        ? "Gemini model listing succeeded"
        : `Gemini probe failed with ${response.status}`,
      details: {
        status: response.status,
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: true,
      check_mode: "live",
      masked_value: `${config.geminiApiKey.slice(0, 6)}...`,
      summary: error instanceof Error ? error.message : "Gemini probe failed",
      details: {
        configured: true,
      },
    };
  }
};

const testOllama = async (): Promise<IntegrationProbeResult> => {
  if (!config.ollamaBaseUrl) {
    return {
      state: "missing",
      configured: false,
      check_mode: "live",
      masked_value: "Not configured",
      summary: "Ollama base URL is not configured",
      details: {
        configured: false,
      },
    };
  }

  try {
    const response = await fetch(`${config.ollamaBaseUrl.replace(/\/$/, "")}/api/tags`);
    return {
      state: response.ok ? "healthy" : "error",
      configured: true,
      check_mode: "live",
      masked_value: config.ollamaBaseUrl,
      summary: response.ok
        ? "Ollama tag listing succeeded"
        : `Ollama probe failed with ${response.status}`,
      details: {
        status: response.status,
      },
    };
  } catch (error) {
    return {
      state: "error",
      configured: true,
      check_mode: "live",
      masked_value: config.ollamaBaseUrl,
      summary: error instanceof Error ? error.message : "Ollama probe failed",
      details: {
        configured: true,
      },
    };
  }
};

const testDatabase = async (): Promise<IntegrationProbeResult> => probeDatabase();

const testWebhooks = async (): Promise<IntegrationProbeResult> => probeWebhooks();
const testJwt = async (): Promise<IntegrationProbeResult> => probeJwtSync();
const testOauth = async (
  key: "google_oauth" | "microsoft_oauth",
): Promise<IntegrationProbeResult> => probeOauthSync(key);
const testSentry = async (): Promise<IntegrationProbeResult> => probeSentrySync();

export const testProviderIntegration = async (
  key: ProviderIntegrationKey,
): Promise<ProviderIntegrationHealthResult> => {
  let probe: IntegrationProbeResult;

  switch (key) {
    case "database":
      probe = await testDatabase();
      break;
    case "redis":
      probe = await testRedis();
      break;
    case "storage":
      probe = await testStorage();
      break;
    case "smtp":
      probe = await testSmtp();
      break;
    case "stripe":
      probe = await testStripe();
      break;
    case "livekit":
      probe = await testLiveKit();
      break;
    case "analytics":
      probe = await testAnalytics();
      break;
    case "google_oauth":
    case "microsoft_oauth":
      probe = await testOauth(key);
      break;
    case "gemini":
      probe = await testGemini();
      break;
    case "ollama":
      probe = await testOllama();
      break;
    case "jwt":
      probe = await testJwt();
      break;
    case "sentry":
      probe = await testSentry();
      break;
    case "webhooks":
      probe = await testWebhooks();
      break;
  }

  return toHealthResult(key, probe);
};

export const getProviderIntegrationHealth = async (): Promise<ProviderIntegrationHealthResult[]> =>
  Promise.all(integrationHealthKeys.map((key) => testProviderIntegration(key)));

export const getProviderReadinessReport = async (): Promise<ProviderReadinessReport> => {
  const [database, redis, storage, smtp, stripe, livekit, analytics, sentry] = await Promise.all([
    testProviderIntegration("database"),
    testProviderIntegration("redis"),
    testProviderIntegration("storage"),
    testProviderIntegration("smtp"),
    testProviderIntegration("stripe"),
    testProviderIntegration("livekit"),
    testProviderIntegration("analytics"),
    testProviderIntegration("sentry"),
  ]);

  const services: ProviderReadinessService[] = [
    database,
    redis,
    storage,
    smtp,
    stripe,
    livekit,
    analytics,
    sentry,
    {
      key: "workers",
      label: "Background Workers",
      required_in_production: true,
      state: redis.state === "healthy" ? "healthy" : "degraded",
      summary:
        redis.state === "healthy"
          ? "Workers can scale across instances"
          : "Workers are limited to single-instance fallbacks until Redis is healthy",
    },
  ].map((service) => ({
    ...service,
    required_in_production: true,
  }));

  const blockers = services
    .filter(
      (service) =>
        config.isProduction && service.required_in_production && service.state !== "healthy",
    )
    .map((service) => `${service.label}: ${service.summary}`);

  const warnings = services
    .filter(
      (service) => !config.isProduction && service.state !== "healthy" && service.key !== "workers",
    )
    .map((service) => `${service.label}: ${service.summary}`);

  return {
    status: blockers.length === 0 ? "ready" : "degraded",
    environment: config.env,
    generated_at: nowIso(),
    services,
    blockers,
    warnings,
  };
};
