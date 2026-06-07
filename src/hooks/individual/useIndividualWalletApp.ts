import { useFooterAppQuery } from "../footer-apps/useFooterApps";

export function useIndividualWalletApp() {
  return useFooterAppQuery("individual", "wallet");
}

export function useWalletOverview() {
  const query = useIndividualWalletApp();

  return {
    ...query,
    data: query.data?.overview ?? [],
    featured: query.data?.featured ?? null,
    metrics: query.data?.metrics ?? [],
    providerStatus: query.data?.provider_status ?? null,
    savedItems: query.data?.saved_items ?? [],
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
    savedItems: query.data?.saved_items ?? [],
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
    savedItems: query.data?.saved_items ?? [],
  };
}
