import {
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  Receipt,
} from "lucide-react";
import { WalletAppIcon } from "../../../footer-apps/icons";
import { useFooterAppQuery } from "../../../hooks/footer-apps/useFooterApps";
import type { WalletAppData } from "../../../types/footer-apps";
import {
  FooterAppFeaturedCard,
  FooterAppMetrics,
  FooterAppProviderBanner,
  FooterAppStatusSection,
  FooterAppVisualSection,
} from "./components";
import type {
  FooterAppConfig,
  FooterAppRuntime,
  FooterAppViewProps,
} from "./types";

function WalletFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const wallet = useFooterAppQuery<WalletAppData>(runtime.apiRole, "wallet");
  const providerStatus = wallet.data?.provider_status ?? null;
  const metrics = wallet.data?.metrics ?? [];

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <FooterAppProviderBanner providerStatus={providerStatus} />
      <FooterAppMetrics metrics={metrics} />

      <FooterAppFeaturedCard
        title="Wallet summary"
        description="The current billing and finance status for this workspace."
        card={wallet.data?.featured ?? null}
      />

      {activeTab.id === "overview" ? (
        <FooterAppVisualSection
          title="Overview"
          subtitle={activeTab.description}
          items={wallet.data?.overview ?? []}
          emptyTitle="No wallet overview yet"
          emptyDescription="Wallet overview cards appear once billing or finance records exist."
        />
      ) : null}

      {activeTab.id === "cards" ? (
        <FooterAppVisualSection
          title="Cards"
          subtitle={activeTab.description}
          items={wallet.data?.cards ?? []}
          emptyTitle="No payment cards available"
          emptyDescription="Payment methods appear here after billing is activated."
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
