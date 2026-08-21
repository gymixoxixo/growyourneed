import type {
  BookingAppData,
  FoodAppData,
  FooterAppAccessContext,
  FooterAppId,
  FooterAppMetric,
  FooterAppProviderStatus,
  FooterSavedItem,
  FooterStatusRow,
  FooterVisualCard,
  MarketAppData,
  MediaAppData,
  ReligionAppData,
  SportAppData,
  StudioAppData,
  WalletAppData,
} from "../../../shared/footer-apps";
import { qAll, qGet } from "../../db-query";
import { fetchFinanceReportData, fetchInvoiceListPage } from "../../routes/individual/finance-lib";
import { AppError } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import { listBillingPlans } from "../billing/catalog";
import {
  getBillingCustomerByIndividualAccountId,
  getBillingCustomerBySchoolId,
  getBillingInvoicesForIndividual,
  getBillingInvoicesForSchool,
  getCurrentBillingSubscription,
  getCurrentBillingSubscriptionForIndividual,
  getDefaultPaymentMethodForIndividual,
  getDefaultPaymentMethodForSchool,
  getSchoolBillingState,
} from "../billing/projection";
import {
  getProviderBillingSummary,
  listProviderBillingInvoices,
  listProviderBillingPlans,
} from "../provider-console";
import { fetchExternalAppPayload } from "./external";
import {
  getFooterAppPreference,
  listFooterAppSavedItems,
  markSavedChannels,
  markSavedVisualCards,
} from "./state";

type ExternalPayload<T> = Omit<T, "provider_status" | "saved_items" | "preference">;

interface SchoolBillingEventRow {
  id: string;
  event_type: string;
  notes: string;
  amount: number | null;
  currency: string | null;
  created_at: string;
}

interface IndividualBillingEventRow {
  id: string;
  event_type: string;
  notes: string;
  amount: number | null;
  currency: string | null;
  created_at: string;
}

interface IndividualFinanceEntryRow {
  id: string;
  entry_type: string;
  label: string;
  amount: number;
  currency: string | null;
  created_at: string;
}

interface FooterSchoolRow {
  id: string;
  name: string;
  plan: string;
  status: string;
  admin_email: string;
  timezone: string;
  trial_ends_at: string | null;
  updated_at: string;
}

type FooterAppData =
  | MediaAppData
  | StudioAppData
  | MarketAppData
  | FoodAppData
  | BookingAppData
  | ReligionAppData
  | SportAppData
  | WalletAppData;

const formatMajorCurrency = (amount: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);

const formatMinorCurrency = (amount: number, currency = "USD") =>
  formatMajorCurrency(amount / 100, currency);

const buildReadyProviderStatus = (provider: string, message: string): FooterAppProviderStatus => ({
  provider,
  configured: true,
  state: "ready",
  message,
});

const countMetric = (
  label: string,
  value: string,
  detail: string,
  tone: FooterAppMetric["tone"],
): FooterAppMetric => ({
  label,
  value,
  detail,
  tone,
});

const mergeCard = (card: FooterVisualCard | null, savedItems: FooterSavedItem[]) => {
  if (!card) {
    return null;
  }

  const [merged] = markSavedVisualCards([card], savedItems);
  return merged;
};

const markWalletSavedItems = (
  data: WalletAppData,
  savedItems: FooterSavedItem[],
): WalletAppData => ({
  ...data,
  featured: mergeCard(data.featured, savedItems),
  overview: markSavedVisualCards(data.overview, savedItems),
  cards: markSavedVisualCards(data.cards, savedItems),
  saved_items: savedItems,
});

const workspaceLabelMap: Record<FooterAppAccessContext["workspace_role"], string> = {
  individual: "individual workspace",
  provider: "provider workspace",
  teacher: "teacher workspace",
  student: "student workspace",
  parent: "parent workspace",
  admin: "school admin workspace",
};

const buildExternalUnavailableCopy = (
  appId: Exclude<FooterAppId, "wallet">,
  context: FooterAppAccessContext,
) => {
  const workspaceLabel = workspaceLabelMap[context.workspace_role];

  switch (appId) {
    case "media":
      return {
        provider: "media",
        message: `Set FOOTER_MEDIA_PROVIDER_URL to load real movies, series, anime, and live TV content for the ${workspaceLabel}.`,
        metrics: [
          countMetric("Provider", "Unavailable", "External media source not configured", "amber"),
          countMetric("Saved", "0", "Saved picks stay local to this workspace", "indigo"),
          countMetric("Live", "0", "Live channels require a connected provider", "sky"),
        ],
      };
    case "studio":
      return {
        provider: "studio",
        message: `Set FOOTER_STUDIO_PROVIDER_URL to load real Canva, images, video, coder, and office workspaces for the ${workspaceLabel}.`,
        metrics: [
          countMetric("Provider", "Unavailable", "External studio source not configured", "amber"),
          countMetric("Pinned", "0", "Saved workspaces stay local to this workspace", "violet"),
          countMetric("Projects", "0", "Projects appear after a provider is connected", "indigo"),
        ],
      };
    case "market":
      return {
        provider: "market",
        message: `Set FOOTER_MARKET_PROVIDER_URL to load real catalog, deals, cart, and orders for the ${workspaceLabel}.`,
        metrics: [
          countMetric("Provider", "Unavailable", "External market source not configured", "amber"),
          countMetric("Saved", "0", "Saved products stay local to this workspace", "amber"),
          countMetric("Orders", "0", "Order activity requires a live provider", "emerald"),
        ],
      };
    case "food":
      return {
        provider: "food",
        message: `Set FOOTER_FOOD_PROVIDER_URL to load real restaurants, groceries, offers, and orders for the ${workspaceLabel}.`,
        metrics: [
          countMetric("Provider", "Unavailable", "External food source not configured", "amber"),
          countMetric("Favorites", "0", "Favorites stay local to this workspace", "rose"),
          countMetric("Orders", "0", "Tracking requires a live food provider", "emerald"),
        ],
      };
    case "booking":
      return {
        provider: "booking",
        message: `Set FOOTER_BOOKING_PROVIDER_URL to load real stays, flights, cars, trips, and saved itineraries for the ${workspaceLabel}.`,
        metrics: [
          countMetric("Provider", "Unavailable", "External booking source not configured", "amber"),
          countMetric("Saved", "0", "Saved items stay local to this workspace", "sky"),
          countMetric("Trips", "0", "Trip data requires a connected provider", "emerald"),
        ],
      };
    case "religion":
      return {
        provider: "religion",
        message: `Set FOOTER_RELIGION_ENABLED=true and FOOTER_RELIGION_PROVIDER_URL to load real prayer, Quran, duas, lectures, and qibla data for the ${workspaceLabel}.`,
        metrics: [
          countMetric(
            "Provider",
            "Unavailable",
            "External religion source not configured",
            "amber",
          ),
          countMetric("Saved", "0", "Saved religion items stay local to this workspace", "emerald"),
          countMetric("Guidance", "0", "Prayer and qibla data require a connected provider", "sky"),
        ],
      };
    case "sport":
      return {
        provider: "sport",
        message: `Set FOOTER_SPORT_ENABLED=true and FOOTER_SPORT_PROVIDER_URL to load real live, scores, teams, highlights, and fitness data for the ${workspaceLabel}.`,
        metrics: [
          countMetric("Provider", "Unavailable", "External sport source not configured", "amber"),
          countMetric("Saved", "0", "Saved sport items stay local to this workspace", "rose"),
          countMetric("Scores", "0", "Fixtures require a connected provider", "emerald"),
        ],
      };
  }
};

const mergeVisualLists = (primary: FooterVisualCard[], secondary: FooterVisualCard[]) => {
  const byId = new Map<string, FooterVisualCard>();
  [...primary, ...secondary].forEach((item) => {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  });
  return [...byId.values()];
};

const mergeStatusLists = (primary: FooterStatusRow[], secondary: FooterStatusRow[]) => {
  const byId = new Map<string, FooterStatusRow>();
  [...primary, ...secondary].forEach((item) => {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  });
  return [...byId.values()];
};

const buildSchoolWalletHistory = async (
  schoolId: string,
  currency: string,
): Promise<FooterStatusRow[]> => {
  const billingEvents = await qAll<SchoolBillingEventRow>(
    `SELECT
         id,
         event_type,
         COALESCE(notes, '') AS notes,
         amount,
         currency,
         created_at
       FROM school_billing_events
       WHERE school_id = ?
       ORDER BY created_at DESC
       LIMIT 10`,
    [schoolId],
  );

  return billingEvents.map((event) => ({
    id: `school-billing-${event.id}`,
    title: event.event_type.replace(/_/g, " "),
    subtitle: null,
    status: "School billing",
    detail: event.notes || "Billing event recorded for this school.",
    amount_label:
      event.amount != null ? formatMajorCurrency(event.amount, event.currency || currency) : null,
    timestamp: event.created_at,
  }));
};

const buildProviderWalletHistory = async (): Promise<FooterStatusRow[]> =>
  (await listProviderBillingInvoices(8)).map((invoice) => ({
    id: `provider-invoice-${invoice.id}`,
    title: invoice.owner_name,
    subtitle: invoice.owner_type,
    status: invoice.status,
    detail: `${invoice.owner_plan} plan billing record from the provider workspace.`,
    amount_label: formatMajorCurrency(invoice.amount_due, "USD"),
    timestamp: invoice.created_at,
  }));

const buildIndividualWalletHistory = async (
  accountId: string,
  financeCurrency: string,
): Promise<FooterStatusRow[]> => {
  const billingEvents = await qAll<IndividualBillingEventRow>(
    `SELECT
         id,
         event_type,
         COALESCE(notes, '') AS notes,
         amount,
         currency,
         created_at
       FROM account_billing_events
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 8`,
    [accountId],
  );

  const financeEntries = await qAll<IndividualFinanceEntryRow>(
    `SELECT
         payments.id AS id,
         payments.entry_type AS entry_type,
         COALESCE(clients.name, invoices.invoice_number) AS label,
         payments.amount AS amount,
         payments.currency AS currency,
         payments.payment_date AS created_at
       FROM finance_invoice_payments payments
       INNER JOIN finance_invoices invoices ON invoices.id = payments.invoice_id
       LEFT JOIN finance_clients clients ON clients.id = invoices.client_id
       WHERE payments.individual_account_id = ?
       ORDER BY payments.payment_date DESC
       LIMIT 8`,
    [accountId],
  );

  const combined = [
    ...billingEvents.map(
      (event): FooterStatusRow => ({
        id: `billing-${event.id}`,
        title: event.event_type.replace(/_/g, " "),
        subtitle: null,
        status: "Billing",
        detail: event.notes || "Billing event recorded for this account.",
        amount_label:
          event.amount != null ? formatMajorCurrency(event.amount, event.currency || "USD") : null,
        timestamp: event.created_at,
      }),
    ),
    ...financeEntries.map(
      (entry): FooterStatusRow => ({
        id: `finance-${entry.id}`,
        title: entry.entry_type === "refund" ? "Refund recorded" : "Payment recorded",
        subtitle: entry.label,
        status: entry.entry_type === "refund" ? "Refund" : "Payment",
        detail: `Finance ledger entry in ${entry.currency || financeCurrency}.`,
        amount_label: formatMajorCurrency(entry.amount, entry.currency || financeCurrency),
        timestamp: entry.created_at,
      }),
    ),
  ];

  return combined
    .sort((left, right) => (right.timestamp ?? "").localeCompare(left.timestamp ?? ""))
    .slice(0, 10);
};

const getSchoolWalletAppData = async (context: FooterAppAccessContext): Promise<WalletAppData> => {
  if (!context.school_id) {
    throw new AppError("School-scoped footer apps require a school id.", 404);
  }

  const school = await qGet<FooterSchoolRow>(
    `SELECT id, name, plan, status, admin_email, timezone, trial_ends_at, updated_at
       FROM schools
       WHERE id = ?`,
    [context.school_id],
  );

  if (!school) {
    throw new AppError("School not found.", 404);
  }

  const preference = (await getFooterAppPreference(context, "wallet")) ?? null;
  const savedItems = await listFooterAppSavedItems(context, "wallet");
  const [schoolBillingState, customer, subscription, paymentMethod, billingInvoices] =
    await Promise.all([
      getSchoolBillingState(context.school_id),
      getBillingCustomerBySchoolId(context.school_id),
      getCurrentBillingSubscription(context.school_id),
      getDefaultPaymentMethodForSchool(context.school_id),
      getBillingInvoicesForSchool(context.school_id, 8),
    ]);
  const planCatalog = await listBillingPlans();
  const selectedPlan = planCatalog.find((plan) => plan.id === school.plan);
  const billingCurrency = subscription?.currency || billingInvoices[0]?.currency || "USD";

  const internalData: WalletAppData = {
    provider_status: buildReadyProviderStatus(
      "internal",
      `Wallet is powered by the existing school billing records for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    metrics: [
      countMetric("Plan", school.plan, "Current school subscription plan", "indigo"),
      countMetric(
        "Billing invoices",
        String(billingInvoices.length),
        "Hosted billing invoices available for this school",
        "amber",
      ),
      countMetric(
        "Subscription",
        subscription?.status || school.status,
        "Current lifecycle state",
        "sky",
      ),
      countMetric(
        "Workspace",
        workspaceLabelMap[context.workspace_role],
        "Current school-scoped footer app role",
        "emerald",
      ),
    ],
    featured: {
      id: `school-wallet-${school.id}`,
      title: selectedPlan?.name || school.plan,
      subtitle: school.name,
      description: subscription?.current_period_end
        ? `Renews ${subscription.current_period_end.slice(0, 10)}`
        : school.trial_ends_at
          ? `Trial ends ${school.trial_ends_at.slice(0, 10)}`
          : "Billing cadence appears after the next subscription update.",
      image_url: null,
      badge: subscription?.status || schoolBillingState?.status || school.status,
      meta_primary:
        subscription?.unit_amount != null
          ? formatMinorCurrency(subscription.unit_amount, billingCurrency)
          : school.admin_email,
      meta_secondary: paymentMethod
        ? `${paymentMethod.brand || "Card"} •••• ${paymentMethod.last4 || "----"}`
        : "No default payment method",
      saved: false,
    },
    overview: [
      {
        id: "school-wallet-overview-billing",
        title: "School billing center",
        subtitle: customer?.email || school.admin_email,
        description: "Subscription, hosted invoices, and customer identity for this school tenant.",
        image_url: null,
        badge: school.plan,
        meta_primary: subscription?.current_period_end?.slice(0, 10) || "No renewal date",
        meta_secondary: subscription?.status || school.status,
        saved: false,
      },
      {
        id: "school-wallet-overview-workspace",
        title: "Workspace visibility",
        subtitle: workspaceLabelMap[context.workspace_role],
        description:
          "This wallet surface follows school tenancy while keeping saved items per user and workspace.",
        image_url: null,
        badge: "Scoped",
        meta_primary: school.timezone,
        meta_secondary: school.admin_email,
        saved: false,
      },
    ],
    cards: [
      {
        id: "school-wallet-payment-method",
        title: paymentMethod
          ? `${paymentMethod.brand || "Card"} ending in ${paymentMethod.last4 || "----"}`
          : "No default payment method",
        subtitle: school.name,
        description: paymentMethod
          ? `Expires ${paymentMethod.exp_month}/${paymentMethod.exp_year}`
          : "Attach a payment method through hosted billing checkout or the billing portal.",
        image_url: null,
        badge: paymentMethod ? "Default" : "Pending",
        meta_primary: paymentMethod?.funding || "Card",
        meta_secondary: paymentMethod?.country || "Country unavailable",
        saved: false,
      },
      {
        id: "school-wallet-customer",
        title: customer?.provider_customer_id || "Customer profile pending",
        subtitle: customer?.email || school.admin_email,
        description: customer?.provider_customer_id
          ? "Stripe customer record already exists for this school."
          : "A hosted checkout will create the provider customer profile the first time billing is activated.",
        image_url: null,
        badge: customer ? "Customer" : "Provisioning",
        meta_primary: selectedPlan?.name || school.plan,
        meta_secondary: subscription?.status || school.status,
        saved: false,
      },
    ],
    bills: billingInvoices.map((invoice) => ({
      id: invoice.id,
      title: invoice.provider_invoice_id,
      subtitle: invoice.billing_reason,
      status: invoice.status,
      detail: invoice.hosted_invoice_url || "Hosted invoice URL unavailable for this record.",
      amount_label:
        invoice.amount_due != null
          ? formatMinorCurrency(invoice.amount_due, invoice.currency || billingCurrency)
          : null,
      timestamp: invoice.created_at,
    })),
    subscriptions: [
      {
        id: "school-wallet-subscription-current",
        title: selectedPlan?.name || school.plan,
        subtitle: subscription?.provider_subscription_id || "No provider subscription id",
        status: subscription?.status || school.status,
        detail: subscription?.current_period_end
          ? `Current period ends ${subscription.current_period_end.slice(0, 10)}`
          : "No active billing period is recorded yet.",
        amount_label:
          subscription?.unit_amount != null
            ? formatMinorCurrency(subscription.unit_amount, billingCurrency)
            : null,
        timestamp: subscription?.current_period_start || school.updated_at,
      },
      ...planCatalog.map((plan) => ({
        id: `school-wallet-plan-${plan.id}`,
        title: plan.name,
        subtitle: plan.tagline || null,
        status: plan.id === school.plan ? "Current plan" : "Catalog",
        detail: plan.description || "Plan details are available in the billing catalog.",
        amount_label: plan.prices[0]
          ? formatMinorCurrency(plan.prices[0].amount, plan.prices[0].currency)
          : null,
        timestamp: school.updated_at,
      })),
    ],
    history: await buildSchoolWalletHistory(context.school_id, billingCurrency),
    saved_items: savedItems,
    preference,
  };

  const externalWallet = await fetchExternalAppPayload<ExternalPayload<WalletAppData>>(
    "wallet",
    context,
  );

  if (!externalWallet) {
    return markWalletSavedItems(internalData, savedItems);
  }

  return markWalletSavedItems(
    {
      ...internalData,
      provider_status: buildReadyProviderStatus(
        "internal+external",
        `Wallet is using internal school billing data with external wallet enrichment for the ${workspaceLabelMap[context.workspace_role]}.`,
      ),
      metrics: [...internalData.metrics, ...externalWallet.metrics].slice(0, 6),
      featured: externalWallet.featured ?? internalData.featured,
      overview: mergeVisualLists(internalData.overview, externalWallet.overview),
      cards: mergeVisualLists(internalData.cards, externalWallet.cards),
      bills: mergeStatusLists(internalData.bills, externalWallet.bills),
      subscriptions: mergeStatusLists(internalData.subscriptions, externalWallet.subscriptions),
      history: mergeStatusLists(internalData.history, externalWallet.history),
    },
    savedItems,
  );
};

const getProviderWalletAppData = async (
  context: FooterAppAccessContext,
): Promise<WalletAppData> => {
  const [preference, savedItems, summary, invoices, plans] = await Promise.all([
    getFooterAppPreference(context, "wallet"),
    listFooterAppSavedItems(context, "wallet"),
    getProviderBillingSummary(),
    listProviderBillingInvoices(8),
    listProviderBillingPlans(),
  ]);

  const internalData: WalletAppData = {
    provider_status: buildReadyProviderStatus(
      "internal",
      "Wallet is powered by the existing provider billing console.",
    ),
    metrics: [
      countMetric(
        "Total revenue",
        formatMajorCurrency(summary.total, "USD"),
        "Aggregate provider revenue",
        "emerald",
      ),
      countMetric(
        "This month",
        formatMajorCurrency(summary.thisMonth, "USD"),
        "Current month recognized revenue",
        "indigo",
      ),
      countMetric(
        "Pending",
        formatMajorCurrency(summary.pending, "USD"),
        "Pending provider receivables",
        "amber",
      ),
      countMetric(
        "Overdue",
        formatMajorCurrency(summary.overdue, "USD"),
        "Overdue balances across tenants",
        "rose",
      ),
    ],
    featured: {
      id: "provider-wallet-featured",
      title: "Provider revenue center",
      subtitle: "All schools and individuals",
      description:
        "Commercial summary for the provider tenant across plan mix, invoices, and active billing records.",
      image_url: null,
      badge: "Provider",
      meta_primary: formatMajorCurrency(summary.schoolRevenue, "USD"),
      meta_secondary: formatMajorCurrency(summary.individualRevenue, "USD"),
      saved: false,
    },
    overview: [
      {
        id: "provider-wallet-school-revenue",
        title: "School revenue",
        subtitle: "Managed school tenants",
        description: "Revenue attributed to school subscriptions.",
        image_url: null,
        badge: "Schools",
        meta_primary: formatMajorCurrency(summary.schoolRevenue, "USD"),
        meta_secondary: `${summary.schoolPlanMix.length} plan groups`,
        saved: false,
      },
      {
        id: "provider-wallet-individual-revenue",
        title: "Individual revenue",
        subtitle: "Direct self-service accounts",
        description: "Revenue attributed to individual accounts.",
        image_url: null,
        badge: "Individuals",
        meta_primary: formatMajorCurrency(summary.individualRevenue, "USD"),
        meta_secondary: `${summary.individualPlanMix.length} plan groups`,
        saved: false,
      },
    ],
    cards: plans.map((plan) => ({
      id: `provider-wallet-plan-${plan.id}`,
      title: plan.name,
      subtitle: plan.id,
      description: "Plan adoption across school and individual customers.",
      image_url: null,
      badge: "Plan",
      meta_primary: `${plan.school_count} schools`,
      meta_secondary: `${plan.individual_count} individuals`,
      saved: false,
    })),
    bills: invoices.map((invoice) => ({
      id: invoice.id,
      title: invoice.owner_name,
      subtitle: invoice.owner_type,
      status: invoice.status,
      detail: `${invoice.owner_plan} plan invoice for ${invoice.owner_name}.`,
      amount_label: formatMajorCurrency(invoice.amount_due, "USD"),
      timestamp: invoice.created_at,
    })),
    subscriptions: plans.map((plan) => ({
      id: `provider-wallet-subscription-${plan.id}`,
      title: plan.name,
      subtitle: null,
      status: "Catalog",
      detail: "Plan distribution across provider-managed customers.",
      amount_label: plan.prices[0]
        ? formatMajorCurrency(plan.prices[0].amount, plan.prices[0].currency)
        : null,
      timestamp: null,
    })),
    history: await buildProviderWalletHistory(),
    saved_items: savedItems,
    preference: preference ?? null,
  };

  const externalWallet = await fetchExternalAppPayload<ExternalPayload<WalletAppData>>(
    "wallet",
    context,
  );

  if (!externalWallet) {
    return markWalletSavedItems(internalData, savedItems);
  }

  return markWalletSavedItems(
    {
      ...internalData,
      provider_status: buildReadyProviderStatus(
        "internal+external",
        "Wallet is using provider console data with external wallet enrichment.",
      ),
      metrics: [...internalData.metrics, ...externalWallet.metrics].slice(0, 6),
      featured: externalWallet.featured ?? internalData.featured,
      overview: mergeVisualLists(internalData.overview, externalWallet.overview),
      cards: mergeVisualLists(internalData.cards, externalWallet.cards),
      bills: mergeStatusLists(internalData.bills, externalWallet.bills),
      subscriptions: mergeStatusLists(internalData.subscriptions, externalWallet.subscriptions),
      history: mergeStatusLists(internalData.history, externalWallet.history),
    },
    savedItems,
  );
};

const getIndividualWalletAppData = async (
  context: FooterAppAccessContext,
): Promise<WalletAppData> => {
  if (!context.individual_account_id) {
    throw new AppError("Individual account not found.", 404);
  }

  const account = await getIndividualAccountById(context.individual_account_id);
  if (!account) {
    throw new AppError("Individual account not found.", 404);
  }

  const preference = (await getFooterAppPreference(context, "wallet")) ?? null;
  const savedItems = await listFooterAppSavedItems(context, "wallet");
  const [customer, subscription, paymentMethod, billingInvoices, financeReport, financeInvoices] =
    await Promise.all([
      getBillingCustomerByIndividualAccountId(context.individual_account_id),
      getCurrentBillingSubscriptionForIndividual(context.individual_account_id),
      getDefaultPaymentMethodForIndividual(context.individual_account_id),
      getBillingInvoicesForIndividual(context.individual_account_id, 8),
      fetchFinanceReportData(context.individual_account_id),
      fetchInvoiceListPage(context.individual_account_id, {
        limit: 6,
        sortBy: "updated_at",
        sortDir: "desc",
      }),
    ]);
  const planCatalog = await listBillingPlans();
  const selectedPlan = planCatalog.find((plan) => plan.id === account.plan);
  const billingCurrency = subscription?.currency || billingInvoices[0]?.currency || "USD";

  const internalData: WalletAppData = {
    provider_status: buildReadyProviderStatus(
      "internal",
      "Wallet is powered by the existing individual billing and finance modules.",
    ),
    metrics: [
      countMetric(
        "Outstanding",
        formatMajorCurrency(financeReport.summary.outstanding_total, "USD"),
        "Balance still open across individual finance invoices",
        "emerald",
      ),
      countMetric(
        "Collected",
        formatMajorCurrency(financeReport.summary.total_collected, "USD"),
        "Revenue already settled inside finance",
        "indigo",
      ),
      countMetric(
        "Billing invoices",
        String(billingInvoices.length),
        "Hosted billing invoices available in this account",
        "amber",
      ),
      countMetric(
        "Subscription",
        subscription?.status || account.status,
        "Current plan lifecycle state",
        "sky",
      ),
    ],
    featured: {
      id: `wallet-${account.id}`,
      title: selectedPlan?.name || account.plan,
      subtitle: account.display_name,
      description: subscription?.current_period_end
        ? `Renews ${subscription.current_period_end.slice(0, 10)}`
        : "Billing cadence will appear after the next subscription update.",
      image_url: null,
      badge: subscription?.status || account.status,
      meta_primary:
        subscription?.unit_amount != null
          ? formatMinorCurrency(subscription.unit_amount, billingCurrency)
          : account.billing_email,
      meta_secondary: paymentMethod
        ? `${paymentMethod.brand || "Card"} •••• ${paymentMethod.last4 || "----"}`
        : "No default payment method",
      saved: false,
    },
    overview: [
      {
        id: "wallet-overview-billing",
        title: "Billing center",
        subtitle: customer?.email || account.billing_email,
        description: "Stripe-backed subscription status, invoices, and customer identity.",
        image_url: null,
        badge: account.plan,
        meta_primary: subscription?.current_period_end?.slice(0, 10) || "No renewal date",
        meta_secondary: subscription?.status || account.status,
        saved: false,
      },
      {
        id: "wallet-overview-finance",
        title: "Finance operations",
        subtitle: `${financeReport.summary.invoice_count} invoices`,
        description: "Individual-only invoice reporting, deliveries, and settlements.",
        image_url: null,
        badge: "Finance",
        meta_primary: formatMajorCurrency(financeReport.summary.total_invoiced, "USD"),
        meta_secondary: `${financeReport.summary.paid_invoice_count} paid`,
        saved: false,
      },
      {
        id: "wallet-overview-support",
        title: "Account billing contact",
        subtitle: account.billing_email,
        description: "Primary address used for subscription and hosted invoice communication.",
        image_url: null,
        badge: "Contact",
        meta_primary: account.slug,
        meta_secondary: account.timezone,
        saved: false,
      },
    ],
    cards: [
      {
        id: "wallet-card-payment-method",
        title: paymentMethod
          ? `${paymentMethod.brand || "Card"} ending in ${paymentMethod.last4 || "----"}`
          : "No default payment method",
        subtitle: customer?.name || account.display_name,
        description: paymentMethod
          ? `Expires ${paymentMethod.exp_month}/${paymentMethod.exp_year}`
          : "Attach a payment method through billing checkout or the customer portal.",
        image_url: null,
        badge: paymentMethod ? "Default" : "Pending",
        meta_primary: paymentMethod?.funding || "Card",
        meta_secondary: paymentMethod?.country || "Country unavailable",
        saved: false,
      },
      {
        id: "wallet-card-customer",
        title: customer?.provider_customer_id || "Customer profile pending",
        subtitle: customer?.email || account.billing_email,
        description: customer?.provider_customer_id
          ? "Stripe customer record already exists for this individual account."
          : "A hosted checkout will create the Stripe customer profile the first time billing is activated.",
        image_url: null,
        badge: customer ? "Customer" : "Provisioning",
        meta_primary: selectedPlan?.name || account.plan,
        meta_secondary: subscription?.status || account.status,
        saved: false,
      },
    ],
    bills: billingInvoices.map((invoice) => ({
      id: invoice.id,
      title: invoice.provider_invoice_id,
      subtitle: invoice.billing_reason,
      status: invoice.status,
      detail: invoice.hosted_invoice_url || "Hosted invoice URL unavailable for this record.",
      amount_label:
        invoice.amount_due != null
          ? formatMinorCurrency(invoice.amount_due, invoice.currency || billingCurrency)
          : null,
      timestamp: invoice.created_at,
    })),
    subscriptions: [
      {
        id: "wallet-subscription-current",
        title: selectedPlan?.name || account.plan,
        subtitle: subscription?.provider_subscription_id || "No provider subscription id",
        status: subscription?.status || account.status,
        detail: subscription?.current_period_end
          ? `Current period ends ${subscription.current_period_end.slice(0, 10)}`
          : "No active billing period is recorded yet.",
        amount_label:
          subscription?.unit_amount != null
            ? formatMinorCurrency(subscription.unit_amount, billingCurrency)
            : null,
        timestamp: subscription?.current_period_start || account.updated_at,
      },
      ...planCatalog.map((plan) => ({
        id: `wallet-plan-${plan.id}`,
        title: plan.name,
        subtitle: plan.tagline || null,
        status: plan.id === account.plan ? "Current plan" : "Catalog",
        detail: plan.description || "Plan details are available in the billing catalog.",
        amount_label: plan.prices[0]
          ? formatMinorCurrency(plan.prices[0].amount, plan.prices[0].currency)
          : null,
        timestamp: account.updated_at,
      })),
      ...financeInvoices.data.map((invoice) => ({
        id: `wallet-finance-subscription-${invoice.id}`,
        title: invoice.client_name,
        subtitle: invoice.invoice_number,
        status: invoice.status,
        detail: "Recent finance invoice surfaced from the individual workspace.",
        amount_label: formatMajorCurrency(invoice.total_amount, invoice.currency),
        timestamp: invoice.updated_at,
      })),
    ],
    history: await buildIndividualWalletHistory(context.individual_account_id, billingCurrency),
    saved_items: savedItems,
    preference,
  };

  const externalWallet = await fetchExternalAppPayload<ExternalPayload<WalletAppData>>(
    "wallet",
    context,
  );

  if (!externalWallet) {
    return markWalletSavedItems(internalData, savedItems);
  }

  return markWalletSavedItems(
    {
      ...internalData,
      provider_status: buildReadyProviderStatus(
        "internal+external",
        "Wallet is using internal billing and finance data with external wallet enrichment.",
      ),
      metrics: [...internalData.metrics, ...externalWallet.metrics].slice(0, 6),
      featured: externalWallet.featured ?? internalData.featured,
      overview: mergeVisualLists(internalData.overview, externalWallet.overview),
      cards: mergeVisualLists(internalData.cards, externalWallet.cards),
      bills: mergeStatusLists(internalData.bills, externalWallet.bills),
      subscriptions: mergeStatusLists(internalData.subscriptions, externalWallet.subscriptions),
      history: mergeStatusLists(internalData.history, externalWallet.history),
    },
    savedItems,
  );
};

const loadMediaAppData = async (context: FooterAppAccessContext): Promise<MediaAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "media");
  const preference = (await getFooterAppPreference(context, "media")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<MediaAppData>>("media", context);

  if (!payload) {
    const copy = buildExternalUnavailableCopy("media", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      movies: [],
      series: [],
      anime: [],
      channels: [],
      continue_watching: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "media",
      `Media is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    movies: markSavedVisualCards(payload.movies, savedItems),
    series: markSavedVisualCards(payload.series, savedItems),
    anime: markSavedVisualCards(payload.anime, savedItems),
    channels: markSavedChannels(payload.channels, savedItems),
    continue_watching: markSavedVisualCards(payload.continue_watching, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadStudioAppData = async (context: FooterAppAccessContext): Promise<StudioAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "studio");
  const preference = (await getFooterAppPreference(context, "studio")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<StudioAppData>>("studio", context);

  if (!payload) {
    const copy = buildExternalUnavailableCopy("studio", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      canva: [],
      images: [],
      video: [],
      coder: [],
      office: [],
      recent_projects: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "studio",
      `Studio is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    canva: markSavedVisualCards(payload.canva, savedItems),
    images: markSavedVisualCards(payload.images, savedItems),
    video: markSavedVisualCards(payload.video, savedItems),
    coder: markSavedVisualCards(payload.coder, savedItems),
    office: markSavedVisualCards(payload.office, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadMarketAppData = async (context: FooterAppAccessContext): Promise<MarketAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "market");
  const preference = (await getFooterAppPreference(context, "market")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<MarketAppData>>("market", context);

  if (!payload) {
    const copy = buildExternalUnavailableCopy("market", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      home: [],
      categories: [],
      deals: [],
      orders: [],
      cart: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "market",
      `Market is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    home: markSavedVisualCards(payload.home, savedItems),
    categories: markSavedVisualCards(payload.categories, savedItems),
    deals: markSavedVisualCards(payload.deals, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadFoodAppData = async (context: FooterAppAccessContext): Promise<FoodAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "food");
  const preference = (await getFooterAppPreference(context, "food")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<FoodAppData>>("food", context);

  if (!payload) {
    const copy = buildExternalUnavailableCopy("food", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      restaurants: [],
      groceries: [],
      offers: [],
      orders: [],
      favorites: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "food",
      `Food is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    restaurants: markSavedVisualCards(payload.restaurants, savedItems),
    groceries: markSavedVisualCards(payload.groceries, savedItems),
    offers: markSavedVisualCards(payload.offers, savedItems),
    favorites: markSavedVisualCards(payload.favorites, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadBookingAppData = async (context: FooterAppAccessContext): Promise<BookingAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "booking");
  const preference = (await getFooterAppPreference(context, "booking")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<BookingAppData>>(
    "booking",
    context,
  );

  if (!payload) {
    const copy = buildExternalUnavailableCopy("booking", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      stays: [],
      flights: [],
      cars: [],
      trips: [],
      saved: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "booking",
      `Booking is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    stays: markSavedVisualCards(payload.stays, savedItems),
    flights: markSavedVisualCards(payload.flights, savedItems),
    cars: markSavedVisualCards(payload.cars, savedItems),
    saved: markSavedVisualCards(payload.saved, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadReligionAppData = async (context: FooterAppAccessContext): Promise<ReligionAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "religion");
  const preference = (await getFooterAppPreference(context, "religion")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<ReligionAppData>>(
    "religion",
    context,
  );

  if (!payload) {
    const copy = buildExternalUnavailableCopy("religion", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      prayer: [],
      quran: [],
      duas: [],
      lectures: [],
      qibla: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "religion",
      `Religion is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    prayer: markSavedVisualCards(payload.prayer, savedItems),
    quran: markSavedVisualCards(payload.quran, savedItems),
    duas: markSavedVisualCards(payload.duas, savedItems),
    lectures: markSavedVisualCards(payload.lectures, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadSportAppData = async (context: FooterAppAccessContext): Promise<SportAppData> => {
  const savedItems = await listFooterAppSavedItems(context, "sport");
  const preference = (await getFooterAppPreference(context, "sport")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<SportAppData>>("sport", context);

  if (!payload) {
    const copy = buildExternalUnavailableCopy("sport", context);
    return {
      provider_status: {
        provider: copy.provider,
        configured: false,
        state: "unavailable",
        message: copy.message,
      },
      metrics: copy.metrics.map((metric, index) =>
        index === 1 ? { ...metric, value: String(savedItems.length) } : metric,
      ),
      featured: null,
      live: [],
      scores: [],
      teams: [],
      highlights: [],
      fitness: [],
      saved_items: savedItems,
      preference,
    };
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "sport",
      `Sport is using the configured external provider for the ${workspaceLabelMap[context.workspace_role]}.`,
    ),
    featured: mergeCard(payload.featured, savedItems),
    live: markSavedVisualCards(payload.live, savedItems),
    teams: markSavedVisualCards(payload.teams, savedItems),
    highlights: markSavedVisualCards(payload.highlights, savedItems),
    saved_items: savedItems,
    preference,
  };
};

const loadWalletAppData = async (context: FooterAppAccessContext): Promise<WalletAppData> => {
  if (context.workspace_role === "provider") {
    return getProviderWalletAppData(context);
  }

  if (context.workspace_role === "individual") {
    return getIndividualWalletAppData(context);
  }

  return getSchoolWalletAppData(context);
};

export const appDataLoaders: Record<
  FooterAppId,
  (context: FooterAppAccessContext) => Promise<FooterAppData>
> = {
  media: loadMediaAppData,
  studio: loadStudioAppData,
  market: loadMarketAppData,
  food: loadFoodAppData,
  booking: loadBookingAppData,
  religion: loadReligionAppData,
  sport: loadSportAppData,
  wallet: loadWalletAppData,
};
