import config from "../../config";
import { AppError } from "../../utils/error-handler";
import type {
  FooterAppAccessContext,
  FooterAppId,
  FooterAppProviderStatus,
} from "../../../shared/footer-apps";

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

export const buildUnavailableProviderStatus = (
  provider: string,
  message: string,
) =>
  ({
    provider,
    configured: false,
    state: "unavailable",
    message,
  }) satisfies FooterAppProviderStatus;

export async function fetchExternalAppPayload<T>(
  appId: FooterAppId,
  context: FooterAppAccessContext,
) {
  const providerRuntime = config.footerAppProviders[appId];

  if (!providerRuntime.enabled || !providerRuntime.url) {
    return null;
  }

  const url = `${providerRuntime.url.replace(/\/+$/, "")}/${appId}`;
  let response: Response;

  try {
    response = await requestWithTimeout(
      url,
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-Footer-App-Role": context.workspace_role,
          "X-Actor-Role": context.actor_role,
          "X-User-Id": context.user_id,
          ...(context.school_id
            ? { "X-School-Id": context.school_id }
            : {}),
          ...(context.individual_account_id
            ? {
                "X-Individual-Account-Id": context.individual_account_id,
              }
            : {}),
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
      `The ${appId} provider is currently unreachable: ${message}`,
      502,
    );
  }

  if (!response.ok) {
    throw new AppError(
      `The ${appId} provider returned ${response.status}.`,
      response.status >= 400 && response.status < 500 ? response.status : 502,
    );
  }

  const payload = (await response.json()) as { data?: T } | T;
  return "data" in payload ? (payload.data as T) : payload;
}
