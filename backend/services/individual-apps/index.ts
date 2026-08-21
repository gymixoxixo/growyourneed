import type {
  IndividualBookingAppData,
  IndividualFoodAppData,
  IndividualFooterAppId,
  IndividualFooterAppMetric,
  IndividualFooterAppPreference,
  IndividualFooterAppProviderStatus,
  IndividualFooterSavedItem,
  IndividualFooterStatusRow,
  IndividualFooterVisualCard,
  IndividualMarketAppData,
  IndividualMediaAppData,
  IndividualReligionAppData,
  IndividualSportAppData,
  IndividualStudioAppData,
  IndividualWalletAppData,
} from "../../../shared/individual-footer-apps";
import { qAll } from "../../db-query";
import { fetchFinanceReportData } from "../../routes/individual/finance-lib";
import { AppError } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import { listBillingPlans } from "../billing/catalog";
import {
  getBillingCustomerByIndividualAccountId,
  getBillingInvoicesForIndividual,
  getCurrentBillingSubscriptionForIndividual,
  getDefaultPaymentMethodForIndividual,
} from "../billing/projection";
import { fetchExternalAppPayload } from "./external";
import {
  getFooterAppPreference,
  listFooterAppSavedItems,
  markSavedChannels,
  markSavedVisualCards,
} from "./state";

type ExternalPayload<T> = Omit<T, "provider_status" | "saved_items" | "preference">;

interface BillingEventHistoryRow {
  id: string;
  event_type: string;
  notes: string;
  amount: number | string | null;
  currency: string | null;
  created_at: string;
}

interface FinancePaymentHistoryRow {
  id: string;
  entry_type: string;
  label: string | null;
  amount: number | string;
  currency: string | null;
  created_at: string;
}

const formatMajorCurrency = (amount: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);

const formatMinorCurrency = (amount: number, currency = "USD") =>
  formatMajorCurrency(amount / 100, currency);

const toCurrencyAmount = (value: number | string | null | undefined) => {
  if (value == null) {
    return null;
  }

  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : null;
};

const formatOptionalMajorCurrency = (
  value: number | string | null | undefined,
  currency = "USD",
) => {
  const amount = toCurrencyAmount(value);
  return amount == null ? null : formatMajorCurrency(amount, currency);
};

const buildReadyProviderStatus = (
  provider: string,
  message: string,
): IndividualFooterAppProviderStatus => ({
  provider,
  configured: true,
  state: "ready",
  message,
});

const buildUnavailableProviderStatus = (
  provider: string,
  message: string,
): IndividualFooterAppProviderStatus => ({
  provider,
  configured: false,
  state: "unavailable",
  message,
});

const countMetric = (
  label: string,
  value: string,
  detail: string,
  tone: IndividualFooterAppMetric["tone"],
): IndividualFooterAppMetric => ({
  label,
  value,
  detail,
  tone,
});

const mergeCard = (
  card: IndividualFooterVisualCard | null,
  savedItems: IndividualFooterSavedItem[],
) => {
  if (!card) {
    return null;
  }

  const [merged] = markSavedVisualCards([card], savedItems);
  return merged;
};

const buildUnavailableMediaData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualMediaAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "media",
    "Set INDIVIDUAL_MEDIA_PROVIDER_URL to load real movies, series, anime, and live TV content.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External media source not configured", "amber"),
    countMetric("Saved", String(savedItems.length), "Personal picks kept locally", "indigo"),
    countMetric("Continue", "0", "Playback progress requires a live provider feed", "sky"),
  ],
  featured: null,
  movies: [],
  series: [],
  anime: [],
  channels: [],
  continue_watching: [],
  saved_items: savedItems,
  preference,
});

const buildUnavailableStudioData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualStudioAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "studio",
    "Set INDIVIDUAL_STUDIO_PROVIDER_URL to load real Canva, image, video, coder, and office workspaces.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External studio source not configured", "amber"),
    countMetric("Pinned", String(savedItems.length), "Saved workspace cards stay local", "violet"),
    countMetric("Projects", "0", "Projects appear after a provider is connected", "indigo"),
  ],
  featured: null,
  canva: [],
  images: [],
  video: [],
  coder: [],
  office: [],
  recent_projects: [],
  saved_items: savedItems,
  preference,
});

const buildUnavailableMarketData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualMarketAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "market",
    "Set INDIVIDUAL_MARKET_PROVIDER_URL to load real catalog, deals, orders, and cart data.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External market source not configured", "amber"),
    countMetric("Saved", String(savedItems.length), "Pinned products are kept locally", "amber"),
    countMetric("Cart", "0", "Cart content depends on a live commerce provider", "emerald"),
  ],
  featured: null,
  home: [],
  categories: [],
  deals: [],
  orders: [],
  cart: [],
  saved_items: savedItems,
  preference,
});

const buildUnavailableFoodData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualFoodAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "food",
    "Set INDIVIDUAL_FOOD_PROVIDER_URL to load real restaurant, grocery, and delivery data.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External food source not configured", "amber"),
    countMetric("Favorites", String(savedItems.length), "Saved restaurants stay local", "rose"),
    countMetric("Orders", "0", "Order tracking requires a live delivery provider", "emerald"),
  ],
  featured: null,
  restaurants: [],
  groceries: [],
  offers: [],
  orders: [],
  favorites: [],
  saved_items: savedItems,
  preference,
});

const buildUnavailableBookingData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualBookingAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "booking",
    "Set INDIVIDUAL_BOOKING_PROVIDER_URL to load real stays, flights, cars, trips, and saved travel data.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External booking source not configured", "amber"),
    countMetric("Saved", String(savedItems.length), "Saved travel items stay local", "sky"),
    countMetric("Trips", "0", "Trips appear after a live booking provider is connected", "emerald"),
  ],
  featured: null,
  stays: [],
  flights: [],
  cars: [],
  trips: [],
  saved: [],
  saved_items: savedItems,
  preference,
});

const buildUnavailableReligionData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualReligionAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "religion",
    "Set INDIVIDUAL_RELIGION_ENABLED=true and INDIVIDUAL_RELIGION_PROVIDER_URL to load real prayer, Quran, duas, lectures, and qibla data.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External religion source not configured", "amber"),
    countMetric("Saved", String(savedItems.length), "Saved religion cards stay local", "emerald"),
    countMetric(
      "Utility",
      "0",
      "Prayer and qibla utilities appear after provider connection",
      "sky",
    ),
  ],
  featured: null,
  prayer: [],
  quran: [],
  duas: [],
  lectures: [],
  qibla: [],
  saved_items: savedItems,
  preference,
});

const buildUnavailableSportData = (
  savedItems: IndividualFooterSavedItem[],
  preference: IndividualFooterAppPreference | null,
): IndividualSportAppData => ({
  provider_status: buildUnavailableProviderStatus(
    "sport",
    "Set INDIVIDUAL_SPORT_ENABLED=true and INDIVIDUAL_SPORT_PROVIDER_URL to load real live, scores, teams, highlights, and fitness data.",
  ),
  metrics: [
    countMetric("Provider", "Unavailable", "External sport source not configured", "amber"),
    countMetric("Saved", String(savedItems.length), "Saved sport cards stay local", "rose"),
    countMetric(
      "Scores",
      "0",
      "Live scores and fixtures appear after provider connection",
      "emerald",
    ),
  ],
  featured: null,
  live: [],
  scores: [],
  teams: [],
  highlights: [],
  fitness: [],
  saved_items: savedItems,
  preference,
});

export const getMediaAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "media");
  const preference = (await getFooterAppPreference(accountId, "media")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualMediaAppData>>(
    "media",
    accountId,
  );

  if (!payload) {
    return buildUnavailableMediaData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "media",
      "Media is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    movies: markSavedVisualCards(payload.movies, savedItems),
    series: markSavedVisualCards(payload.series, savedItems),
    anime: markSavedVisualCards(payload.anime, savedItems),
    channels: markSavedChannels(payload.channels, savedItems),
    continue_watching: markSavedVisualCards(payload.continue_watching, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualMediaAppData;
};

export const getStudioAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "studio");
  const preference = (await getFooterAppPreference(accountId, "studio")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualStudioAppData>>(
    "studio",
    accountId,
  );

  if (!payload) {
    return buildUnavailableStudioData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "studio",
      "Studio is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    canva: markSavedVisualCards(payload.canva, savedItems),
    images: markSavedVisualCards(payload.images, savedItems),
    video: markSavedVisualCards(payload.video, savedItems),
    coder: markSavedVisualCards(payload.coder, savedItems),
    office: markSavedVisualCards(payload.office, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualStudioAppData;
};

export const getMarketAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "market");
  const preference = (await getFooterAppPreference(accountId, "market")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualMarketAppData>>(
    "market",
    accountId,
  );

  if (!payload) {
    return buildUnavailableMarketData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "market",
      "Market is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    home: markSavedVisualCards(payload.home, savedItems),
    categories: markSavedVisualCards(payload.categories, savedItems),
    deals: markSavedVisualCards(payload.deals, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualMarketAppData;
};

export const getFoodAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "food");
  const preference = (await getFooterAppPreference(accountId, "food")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualFoodAppData>>(
    "food",
    accountId,
  );

  if (!payload) {
    return buildUnavailableFoodData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "food",
      "Food is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    restaurants: markSavedVisualCards(payload.restaurants, savedItems),
    groceries: markSavedVisualCards(payload.groceries, savedItems),
    offers: markSavedVisualCards(payload.offers, savedItems),
    favorites: markSavedVisualCards(payload.favorites, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualFoodAppData;
};

export const getBookingAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "booking");
  const preference = (await getFooterAppPreference(accountId, "booking")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualBookingAppData>>(
    "booking",
    accountId,
  );

  if (!payload) {
    return buildUnavailableBookingData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "booking",
      "Booking is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    stays: markSavedVisualCards(payload.stays, savedItems),
    flights: markSavedVisualCards(payload.flights, savedItems),
    cars: markSavedVisualCards(payload.cars, savedItems),
    saved: markSavedVisualCards(payload.saved, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualBookingAppData;
};

export const getReligionAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "religion");
  const preference = (await getFooterAppPreference(accountId, "religion")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualReligionAppData>>(
    "religion",
    accountId,
  );

  if (!payload) {
    return buildUnavailableReligionData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "religion",
      "Religion is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    prayer: markSavedVisualCards(payload.prayer, savedItems),
    quran: markSavedVisualCards(payload.quran, savedItems),
    duas: markSavedVisualCards(payload.duas, savedItems),
    lectures: markSavedVisualCards(payload.lectures, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualReligionAppData;
};

export const getSportAppData = async (accountId: string) => {
  const savedItems = await listFooterAppSavedItems(accountId, "sport");
  const preference = (await getFooterAppPreference(accountId, "sport")) ?? null;
  const payload = await fetchExternalAppPayload<ExternalPayload<IndividualSportAppData>>(
    "sport",
    accountId,
  );

  if (!payload) {
    return buildUnavailableSportData(savedItems, preference);
  }

  return {
    ...payload,
    provider_status: buildReadyProviderStatus(
      "sport",
      "Sport is using the configured external provider.",
    ),
    featured: mergeCard(payload.featured, savedItems),
    live: markSavedVisualCards(payload.live, savedItems),
    teams: markSavedVisualCards(payload.teams, savedItems),
    highlights: markSavedVisualCards(payload.highlights, savedItems),
    saved_items: savedItems,
    preference,
  } satisfies IndividualSportAppData;
};

const buildWalletHistory = async (
  accountId: string,
  financeCurrency: string,
): Promise<IndividualFooterStatusRow[]> => {
  const billingEvents = await qAll<BillingEventHistoryRow>(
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

  const financeEntries = await qAll<FinancePaymentHistoryRow>(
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
      (event): IndividualFooterStatusRow => ({
        id: `billing-${event.id}`,
        title: event.event_type.replace(/_/g, " "),
        subtitle: null,
        status: "Billing",
        detail: event.notes || "Billing event recorded for this account.",
        amount_label: formatOptionalMajorCurrency(event.amount, event.currency || "USD"),
        timestamp: event.created_at,
      }),
    ),
    ...financeEntries.map(
      (entry): IndividualFooterStatusRow => ({
        id: `finance-${entry.id}`,
        title: entry.entry_type === "refund" ? "Refund recorded" : "Payment recorded",
        subtitle: entry.label,
        status: entry.entry_type === "refund" ? "Refund" : "Payment",
        detail: `Finance ledger entry in ${entry.currency || financeCurrency}.`,
        amount_label: formatOptionalMajorCurrency(entry.amount, entry.currency || financeCurrency),
        timestamp: entry.created_at,
      }),
    ),
  ];

  return combined
    .sort((left, right) => (right.timestamp ?? "").localeCompare(left.timestamp ?? ""))
    .slice(0, 10);
};

type IndividualAccount = NonNullable<Awaited<ReturnType<typeof getIndividualAccountById>>>;
type BillingCustomer = Awaited<ReturnType<typeof getBillingCustomerByIndividualAccountId>>;
type BillingSubscription = Awaited<ReturnType<typeof getCurrentBillingSubscriptionForIndividual>>;
type BillingPaymentMethod = Awaited<ReturnType<typeof getDefaultPaymentMethodForIndividual>>;
type BillingInvoice = Awaited<ReturnType<typeof getBillingInvoicesForIndividual>>[number];
type FinanceReport = Awaited<ReturnType<typeof fetchFinanceReportData>>;
type BillingPlan = Awaited<ReturnType<typeof listBillingPlans>>[number];

interface WalletAppContext {
  account: IndividualAccount;
  billingCurrency: string;
  billingInvoices: BillingInvoice[];
  customer: BillingCustomer;
  financeReport: FinanceReport;
  paymentMethod: BillingPaymentMethod;
  planCatalog: BillingPlan[];
  selectedPlan: BillingPlan | undefined;
  subscription: BillingSubscription;
}

const buildWalletProviderStatus = (): IndividualFooterAppProviderStatus => ({
  provider: "internal",
  configured: true,
  state: "ready",
  message: "Wallet is powered by the existing individual billing and finance modules.",
});

const buildWalletMetrics = ({
  account,
  billingInvoices,
  financeReport,
  subscription,
}: WalletAppContext): IndividualFooterAppMetric[] => [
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
];

const buildWalletFeaturedCard = ({
  account,
  billingCurrency,
  paymentMethod,
  selectedPlan,
  subscription,
}: WalletAppContext): IndividualFooterVisualCard => ({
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
    ? `${paymentMethod.brand || "Card"} ending in ${paymentMethod.last4 || "----"}`
    : "No default payment method",
  saved: false,
});

const buildWalletOverviewCards = ({
  account,
  customer,
  financeReport,
  subscription,
}: WalletAppContext): IndividualFooterVisualCard[] => [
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
];

const buildWalletCards = ({
  account,
  customer,
  paymentMethod,
  selectedPlan,
  subscription,
}: WalletAppContext): IndividualFooterVisualCard[] => [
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
];

const buildWalletBills = ({
  billingCurrency,
  billingInvoices,
}: WalletAppContext): IndividualFooterStatusRow[] =>
  billingInvoices.map((invoice) => ({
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
  }));

const buildWalletSubscriptions = ({
  account,
  billingCurrency,
  planCatalog,
  selectedPlan,
  subscription,
}: WalletAppContext): IndividualFooterStatusRow[] => [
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
];

export const getWalletAppData = async (accountId: string): Promise<IndividualWalletAppData> => {
  const account = await getIndividualAccountById(accountId);
  if (!account) {
    throw new AppError("Individual account not found.", 404);
  }

  const preference = (await getFooterAppPreference(accountId, "wallet")) ?? null;
  const [billingInvoices, subscription, customer, financeReport, paymentMethod] = await Promise.all(
    [
      getBillingInvoicesForIndividual(accountId, 8),
      getCurrentBillingSubscriptionForIndividual(accountId),
      getBillingCustomerByIndividualAccountId(accountId),
      fetchFinanceReportData(accountId),
      getDefaultPaymentMethodForIndividual(accountId),
    ],
  );
  const billingCurrency = subscription?.currency || billingInvoices[0]?.currency || "USD";
  const planCatalog = await listBillingPlans();
  const context: WalletAppContext = {
    account,
    billingCurrency,
    billingInvoices,
    customer,
    financeReport,
    paymentMethod,
    planCatalog,
    selectedPlan: planCatalog.find((plan) => plan.id === account.plan),
    subscription,
  };

  return {
    provider_status: buildWalletProviderStatus(),
    metrics: buildWalletMetrics(context),
    featured: buildWalletFeaturedCard(context),
    overview: buildWalletOverviewCards(context),
    cards: buildWalletCards(context),
    bills: buildWalletBills(context),
    subscriptions: buildWalletSubscriptions(context),
    history: await buildWalletHistory(accountId, billingCurrency),
    preference,
  };
};

export const appDataLoaders: Record<
  IndividualFooterAppId,
  (
    accountId: string,
  ) => Promise<
    | IndividualMediaAppData
    | IndividualStudioAppData
    | IndividualMarketAppData
    | IndividualFoodAppData
    | IndividualBookingAppData
    | IndividualReligionAppData
    | IndividualSportAppData
    | IndividualWalletAppData
  >
> = {
  media: getMediaAppData,
  studio: getStudioAppData,
  market: getMarketAppData,
  food: getFoodAppData,
  booking: getBookingAppData,
  religion: getReligionAppData,
  sport: getSportAppData,
  wallet: getWalletAppData,
};
