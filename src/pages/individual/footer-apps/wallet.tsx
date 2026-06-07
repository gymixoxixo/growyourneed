import {
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  Receipt,
} from "lucide-react";
import { WalletAppIcon } from "../../../footer-apps/icons";
import { useFooterAppQuery } from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterSavedItem,
  FooterVisualCard,
} from "../../../types/footer-apps";
import {
  FooterAppActionError,
  FooterAppFeaturedCard,
  FooterAppMetrics,
  FooterAppProviderBanner,
  FooterAppQueryState,
  FooterAppSavedItemsSection,
  FooterAppStatusSection,
  FooterAppVisualSection,
} from "./components";
import type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppViewProps,
} from "./types";
import { useFooterSavedItemActions } from "./useFooterSavedItemActions";

const savedToCard = (item: FooterSavedItem): FooterVisualCard => ({
  id: item.external_id,
  title: item.title,
  subtitle: item.subtitle,
  description: "Saved from your wallet workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function WalletFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const wallet = useFooterAppQuery(runtime.apiRole, "wallet");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "wallet",
    activeTabId: activeTab.id,
  });
  const providerStatus = wallet.data?.provider_status ?? null;
  const metrics = wallet.data?.metrics ?? [];
  const savedItems = wallet.data?.saved_items ?? [];

  if (wallet.isLoading || wallet.isError) {
    return (
      <FooterAppQueryState
        isLoading={wallet.isLoading}
        isError={wallet.isError}
        onRetry={() => {
          void wallet.refetch();
        }}
        title="Wallet is unavailable"
        description="We couldn't load your wallet footer app right now."
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <FooterAppProviderBanner providerStatus={providerStatus} />
      <FooterAppMetrics metrics={metrics} />
      <FooterAppActionError
        error={savedActions.actionError}
        onRetry={savedActions.retryLastAction}
        onDismiss={savedActions.resetActionError}
      />

      <FooterAppFeaturedCard
        title="Wallet summary"
        description="The current billing and finance status for this workspace."
        card={wallet.data?.featured ?? null}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
      />

      {activeTab.id === "overview" ? (
        <FooterAppVisualSection
          title="Overview"
          subtitle={activeTab.description}
          items={wallet.data?.overview ?? []}
          emptyTitle="No wallet overview yet"
          emptyDescription="Wallet overview cards appear once billing or finance records exist."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      ) : null}

      {activeTab.id === "cards" ? (
        <FooterAppVisualSection
          title="Cards"
          subtitle={activeTab.description}
          items={wallet.data?.cards ?? []}
          emptyTitle="No payment cards available"
          emptyDescription="Payment methods appear here after billing is activated."
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      ) : null}

      {activeTab.id === "bills" ? (
        <FooterAppStatusSection
          title="Bills"
          subtitle={activeTab.description}
          items={wallet.data?.bills ?? []}
          emptyTitle="No bills available"
          emptyDescription="Hosted billing invoices appear here when they exist."
        />
      ) : null}

      {activeTab.id === "subscriptions" ? (
        <FooterAppStatusSection
          title="Subscriptions"
          subtitle={activeTab.description}
          items={wallet.data?.subscriptions ?? []}
          emptyTitle="No subscription data available"
          emptyDescription="Subscription and plan rows appear here when billing is active."
        />
      ) : null}

      {activeTab.id === "history" ? (
        <FooterAppStatusSection
          title="History"
          subtitle={activeTab.description}
          items={wallet.data?.history ?? []}
          emptyTitle="No history available"
          emptyDescription="Billing events and finance ledger activity appear here when they exist."
        />
      ) : null}

      <FooterAppSavedItemsSection
        title="Saved wallet cards"
        subtitle="Pinned billing and finance cards remain attached to this workspace."
        items={savedItems}
        emptyTitle="No saved wallet cards"
        emptyDescription="Use the bookmark button on a wallet card to keep it here."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
    </div>
  );
}

export const walletFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/wallet`;

  return {
    id: "wallet",
    icon: WalletAppIcon,
    eyebrow: "Wallet Workspace",
    title: "Wallet",
    description:
      "A route-backed commercial workspace for billing, subscriptions, payment methods, and history.",
    tone: "emerald",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "overview",
        label: "Overview",
        icon: LayoutDashboard,
        description: "Commercial summary cards across internal billing and connected finance data.",
        route: `${baseRoute}/overview`,
      },
      {
        id: "cards",
        label: "Cards",
        icon: CreditCard,
        description: "Saved payment method, customer identity, and related card surfaces.",
        route: `${baseRoute}/cards`,
      },
      {
        id: "bills",
        label: "Bills",
        icon: Receipt,
        description: "Hosted billing invoices and due-state rows for the active workspace.",
        route: `${baseRoute}/bills`,
      },
      {
        id: "subscriptions",
        label: "Subscriptions",
        icon: FileText,
        description: "Current plan state and subscription lifecycle rows for the active workspace.",
        route: `${baseRoute}/subscriptions`,
      },
      {
        id: "history",
        label: "History",
        icon: History,
        description: "Billing events and wallet activity tied to the active workspace.",
        route: `${baseRoute}/history`,
      },
    ],
    Component: (props) => <WalletFooterAppView {...props} runtime={runtime} />,
  };
};
