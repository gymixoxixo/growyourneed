import apiClient from "../../lib/api-client";

export interface ApiEnvelope<T> {
  status: string;
  data: T;
}

export async function providerGet<T>(
  path: string,
  params?: Record<string, unknown>,
) {
  const { data } = await apiClient.get<ApiEnvelope<T>>(path, { params });
  return data.data;
}

export async function providerPost<T>(
  path: string,
  body?: Record<string, unknown>,
) {
  const { data } = await apiClient.post<ApiEnvelope<T>>(path, body ?? {});
  return data.data;
}

export async function providerPatch<T>(
  path: string,
  body?: Record<string, unknown>,
) {
  const { data } = await apiClient.patch<ApiEnvelope<T>>(path, body ?? {});
  return data.data;
}

export async function providerDelete<T>(path: string) {
  const { data } = await apiClient.delete<ApiEnvelope<T>>(path);
  return data.data;
}
