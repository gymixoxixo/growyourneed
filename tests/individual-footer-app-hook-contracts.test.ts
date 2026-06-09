import { describe, expect, it, vi } from "vitest";
import { useFooterAppQuery } from "../apps/web/src/hooks/footer-apps/useFooterApps";
import { useBookingSaved } from "../apps/web/src/hooks/individual/useIndividualBookingApp";
import { useFoodOrders } from "../apps/web/src/hooks/individual/useIndividualFoodApp";
import {
  useMarketCart,
  useMarketOrders,
} from "../apps/web/src/hooks/individual/useIndividualMarketApp";
import {
  useStudioAssets,
  useStudioProjects,
} from "../apps/web/src/hooks/individual/useIndividualStudioApp";
import {
  useWalletBills,
  useWalletHistory,
  useWalletOverview,
} from "../apps/web/src/hooks/individual/useIndividualWalletApp";
import type { FooterAppDataForId } from "../apps/web/src/types/footer-apps";
import type {
  IndividualBookingAppData,
  IndividualFoodAppData,
  IndividualFooterAppId,
  IndividualFooterAppMetric,
  IndividualFooterAppProviderStatus,
  IndividualFooterSavedItem,
  IndividualFooterStatusRow,
  IndividualFooterVisualCard,
  IndividualMarketAppData,
  IndividualStudioAppData,
  IndividualWalletAppData,
} from "../apps/web/src/types/individual";

vi.mock("../apps/web/src/hooks/footer-apps/useFooterApps", () => ({
  useFooterAppQuery: vi.fn(),
}));

const providerStatus: IndividualFooterAppProviderStatus = {
  provider: "internal",
  configured: true,
  state: "ready",
  message: "Ready",
};

const metric: IndividualFooterAppMetric = {
  label: "Items",
  value: "1",
  detail: "One saved item",
  tone: "indigo",
};

const visualCard: IndividualFooterVisualCard = {
  id: "card-1",
  title: "Primary card",
  subtitle: "Contract fixture",
  description: "A route-backed saved-item fixture.",
  image_url: null,
  badge: null,
  meta_primary: null,
  meta_secondary: null,
  saved: true,
};

const statusRow: IndividualFooterStatusRow = {
  id: "row-1",
  title: "Status row",
  subtitle: null,
  status: "active",
  detail: "Contract fixture",
  amount_label: null,
  timestamp: null,
};

const createSavedItem = (appId: IndividualFooterAppId): IndividualFooterSavedItem => ({
  id: `${appId}-saved-1`,
  app_id: appId,
  tab_id: "overview",
  external_id: `${appId}-external-1`,
  title: `${appId} saved item`,
  subtitle: null,
  image_url: null,
  metadata_json: "{}",
  created_at: "2026-06-04T00:00:00.000Z",
  updated_at: "2026-06-04T00:00:00.000Z",
});

const setFooterAppData = <TAppId extends IndividualFooterAppId>(
  _appId: TAppId,
  data: FooterAppDataForId<TAppId>,
) => {
  vi.mocked(useFooterAppQuery).mockReturnValue({
    data,
  } as ReturnType<typeof useFooterAppQuery<TAppId>>);
};

describe("Individual footer app hook contracts", () => {
  it("carries saved items through flattened Studio helpers", () => {
    const savedItems = [createSavedItem("studio")];
    const data: IndividualStudioAppData = {
      provider_status: providerStatus,
      metrics: [metric],
      featured: visualCard,
      canva: [visualCard],
      images: [],
      video: [],
      coder: [],
      office: [],
      recent_projects: [statusRow],
      saved_items: savedItems,
      preference: null,
    };

    setFooterAppData("studio", data);

    expect(useStudioProjects("canva").savedItems).toBe(savedItems);
    expect(useStudioAssets("canva").savedItems).toBe(savedItems);
  });

  it("carries saved items through order, cart, saved-trip, and wallet helpers", () => {
    const marketSavedItems = [createSavedItem("market")];
    const marketData: IndividualMarketAppData = {
      provider_status: providerStatus,
      metrics: [metric],
      featured: visualCard,
      home: [visualCard],
      categories: [],
      deals: [],
      orders: [statusRow],
      cart: [statusRow],
      saved_items: marketSavedItems,
      preference: null,
    };

    setFooterAppData("market", marketData);

    expect(useMarketOrders().savedItems).toBe(marketSavedItems);
    expect(useMarketCart().savedItems).toBe(marketSavedItems);

    const foodSavedItems = [createSavedItem("food")];
    const foodData: IndividualFoodAppData = {
      provider_status: providerStatus,
      metrics: [metric],
      featured: visualCard,
      restaurants: [visualCard],
      groceries: [],
      offers: [],
      orders: [statusRow],
      favorites: [],
      saved_items: foodSavedItems,
      preference: null,
    };

    setFooterAppData("food", foodData);

    expect(useFoodOrders().savedItems).toBe(foodSavedItems);

    const bookingSavedItems = [createSavedItem("booking")];
    const bookingData: IndividualBookingAppData = {
      provider_status: providerStatus,
      metrics: [metric],
      featured: visualCard,
      stays: [visualCard],
      flights: [],
      cars: [],
      trips: [statusRow],
      saved: [visualCard],
      saved_items: bookingSavedItems,
      preference: null,
    };

    setFooterAppData("booking", bookingData);

    expect(useBookingSaved().savedItems).toBe(bookingSavedItems);

    const walletSavedItems = [createSavedItem("wallet")];
    const walletData: IndividualWalletAppData = {
      provider_status: providerStatus,
      metrics: [metric],
      featured: visualCard,
      overview: [visualCard],
      cards: [visualCard],
      bills: [statusRow],
      subscriptions: [statusRow],
      history: [statusRow],
      saved_items: walletSavedItems,
      preference: null,
    };

    setFooterAppData("wallet", walletData);

    expect(useWalletOverview().savedItems).toBe(walletSavedItems);
    expect(useWalletBills().savedItems).toBe(walletSavedItems);
    expect(useWalletHistory().savedItems).toBe(walletSavedItems);
  });
});
