import { AppError } from "../../utils/error-handler";
import type {
  IndividualFooterAppId,
  IndividualFooterAppProviderStatus,
} from "../../../shared/individual-footer-apps";

const requestWithTimeout = async (
  url: string,
  init: RequestInit,
  timeoutMs = 8000,
) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
};

const providerEnvMap: Record<
  Exclude<IndividualFooterAppId, "wallet">,
  {
    url: string;
    token: string;
    label: string;
    enabled?: string;
    timeoutMs?: string;
  }
> = {
  media: {
    url: "INDIVIDUAL_MEDIA_PROVIDER_URL",
    token: "INDIVIDUAL_MEDIA_PROVIDER_TOKEN",
    label: "media",
  },
  studio: {
    url: "INDIVIDUAL_STUDIO_PROVIDER_URL",
    token: "INDIVIDUAL_STUDIO_PROVIDER_TOKEN",
    label: "studio",
  },
  market: {
    url: "INDIVIDUAL_MARKET_PROVIDER_URL",
    token: "INDIVIDUAL_MARKET_PROVIDER_TOKEN",
    label: "market",
  },
  food: {
    url: "INDIVIDUAL_FOOD_PROVIDER_URL",
    token: "INDIVIDUAL_FOOD_PROVIDER_TOKEN",
    label: "food",
  },
  booking: {
    url: "INDIVIDUAL_BOOKING_PROVIDER_URL",
    token: "INDIVIDUAL_BOOKING_PROVIDER_TOKEN",
    label: "booking",
  },
  religion: {
    enabled: "INDIVIDUAL_RELIGION_ENABLED",
    url: "INDIVIDUAL_RELIGION_PROVIDER_URL",
    token: "INDIVIDUAL_RELIGION_PROVIDER_TOKEN",
    timeoutMs: "INDIVIDUAL_RELIGION_PROVIDER_TIMEOUT_MS",
    label: "religion",
  },
  sport: {
    enabled: "INDIVIDUAL_SPORT_ENABLED",
    url: "INDIVIDUAL_SPORT_PROVIDER_URL",
    token: "INDIVIDUAL_SPORT_PROVIDER_TOKEN",
    timeoutMs: "INDIVIDUAL_SPORT_PROVIDER_TIMEOUT_MS",
    label: "sport",
  },
};

const resolveTimeoutMs = (value: string | undefined) => {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 8000;
};

const resolveProviderRuntime = (
  appId: Exclude<IndividualFooterAppId, "wallet">,
) => {
  const providerConfig = providerEnvMap[appId];
  const baseUrl = process.env[providerConfig.url]?.trim();
  const token = process.env[providerConfig.token]?.trim();
  const enabledValue = providerConfig.enabled
    ? process.env[providerConfig.enabled]?.trim().toLowerCase()
    : undefined;
  const isExplicitlyEnabled = enabledValue === "true";
  const isExplicitlyDisabled = enabledValue === "false";

  if (isExplicitlyDisabled || (!isExplicitlyEnabled && !baseUrl)) {
    return null;
  }

  return {
    label: providerConfig.label,
    baseUrl,
    token,
    timeoutMs: resolveTimeoutMs(
      providerConfig.timeoutMs
        ? process.env[providerConfig.timeoutMs]
        : undefined,
    ),
  };
};

export const buildUnavailableProviderStatus = (
  provider: string,
  message: string,
) =>
  ({
    provider,
    configured: false,
    state: "unavailable",
    message,
  }) satisfies IndividualFooterAppProviderStatus;

export async function fetchExternalAppPayload<T>(
  appId: Exclude<IndividualFooterAppId, "wallet">,
  accountId: string,
) {
  const providerRuntime = resolveProviderRuntime(appId);

  if (!providerRuntime?.baseUrl) {
    return null;
  }

  const url = `${providerRuntime.baseUrl.replace(/\/+$/, "")}/${appId}`;
  let response: Response;

  try {
    response = await requestWithTimeout(
      url,
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-Individual-Account-Id": accountId,
          ...(providerRuntime.token
            ? { Authorization: `Bearer ${providerRuntime.token}` }
            : {}),
        },
      },
      providerRuntime.timeoutMs,
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown provider error";
    throw new AppError(
      `The ${providerRuntime.label} provider is currently unreachable: ${message}`,
      502,
    );
  }

  if (!response.ok) {
    throw new AppError(
      `The ${providerRuntime.label} provider returned ${response.status}.`,
      response.status >= 400 && response.status < 500 ? response.status : 502,
    );
  }

  const payload = (await response.json()) as { data?: T } | T;
  return "data" in payload ? (payload.data as T) : payload;
}
