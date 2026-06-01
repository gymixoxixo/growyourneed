import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

export interface ParentAIProviderInfo {
  provider: "ollama" | "gemini";
  model: string;
  providerStatus:
    | "connected"
    | "starting"
    | "offline"
    | "missing_model"
    | "missing_key";
  ready: boolean;
  statusMessage: string;
  autoStartSupported: boolean;
  manualCommand?: string;
  capabilities: {
    chat: boolean;
    training: boolean;
  };
}

const PARENT_AI_PROVIDER_QUERY_KEY = ["parent-ai-provider"] as const;

export function useParentAIProvider() {
  return useQuery<ParentAIProviderInfo>({
    queryKey: PARENT_AI_PROVIDER_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: ParentAIProviderInfo;
      }>("/concierge/provider");
      return data.data;
    },
    staleTime: 60_000,
    refetchInterval: (query) =>
      query.state.data?.providerStatus === "starting" ? 3_000 : false,
  });
}
