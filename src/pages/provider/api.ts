import { isAxiosError } from "axios";
import apiClient from "../../lib/api-client";
import type { ProviderSettingsOverview } from "../../types/provider";

export interface ApiEnvelope<T> {
  status: string;
  data: T;
}

export interface ProviderApiErrorBody {
  message?: string;
}

export interface ProviderErrorLike {
  message?: string;
  response?: {
    data?: ProviderApiErrorBody;
  };
}

type QueryValue = string | number | boolean | null | undefined;

export const providerSettingsOverviewQueryKey = [
  "provider",
  "settings",
  "overview",
] as const;

export async function providerGet<T>(
  path: string,
  params?: Record<string, QueryValue>,
) {
  const { data } = await apiClient.get<ApiEnvelope<T>>(path, { params });
  return data.data;
}

export async function providerPost<T, TBody extends object>(
  path: string,
  body?: TBody,
) {
  const { data } = await apiClient.post<ApiEnvelope<T>>(path, body ?? {});
  return data.data;
}

export async function providerPut<T, TBody extends object>(
  path: string,
  body?: TBody,
) {
  const { data } = await apiClient.put<ApiEnvelope<T>>(path, body ?? {});
  return data.data;
}

export async function providerPatch<T, TBody extends object>(
  path: string,
  body?: TBody,
) {
  const { data } = await apiClient.patch<ApiEnvelope<T>>(path, body ?? {});
  return data.data;
}

export async function providerDelete<T>(path: string) {
  const { data } = await apiClient.delete<ApiEnvelope<T>>(path);
  return data.data;
}

export function getProviderErrorMessage(
  error: ProviderErrorLike | Error | null | undefined,
  fallback: string,
): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  if (error?.message && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
}

export function getProviderSettingsOverview() {
  return providerGet<ProviderSettingsOverview>("/provider/settings/overview");
}
