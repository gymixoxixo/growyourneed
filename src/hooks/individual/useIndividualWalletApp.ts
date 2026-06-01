import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";
import type { IndividualWalletAppData } from "../../types/individual";
import { individualQueryKeys } from "../../types/individual";

export function useIndividualWalletApp() {
  return useQuery<IndividualWalletAppData>({
    queryKey: individualQueryKeys.footerApp("wallet"),
    queryFn: async () => {
      const { data } = await apiClient.get("/individual/apps/wallet");
      return data.data as IndividualWalletAppData;
    },
  });
}

export function useWalletOverview() {
  const query = useIndividualWalletApp();

  return {
    ...query,
    data: query.data?.overview ?? [],
    featured: query.data?.featured ?? null,
    metrics: query.data?.metrics ?? [],
    providerStatus: query.data?.provider_status ?? null,
  };
}

export function useWalletBills() {
  const query = useIndividualWalletApp();

  return {
    ...query,
    data: query.data?.bills ?? [],
    cards: query.data?.cards ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
  };
}

export function useWalletHistory() {
  const query = useIndividualWalletApp();

  return {
    ...query,
    data: query.data?.history ?? [],
    subscriptions: query.data?.subscriptions ?? [],
    providerStatus: query.data?.provider_status ?? null,
    metrics: query.data?.metrics ?? [],
  };
}
