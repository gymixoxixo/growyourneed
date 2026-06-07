export const footerAppIds = [
  "media",
  "studio",
  "market",
  "food",
  "booking",
  "religion",
  "sport",
  "wallet",
] as const;

export type FooterAppId = (typeof footerAppIds)[number];

export const footerAppTabIds = {
  media: ["movies", "series", "anime", "live-tv"],
  studio: ["canva", "images", "video", "coder", "office"],
  market: ["home", "categories", "orders", "deals", "cart"],
  food: ["restaurants", "groceries", "offers", "orders", "favorites"],
  booking: ["stays", "flights", "cars", "trips", "saved"],
  religion: ["prayer", "quran", "duas", "lectures", "qibla"],
  sport: ["live", "scores", "teams", "highlights", "fitness"],
  wallet: ["overview", "cards", "bills", "subscriptions", "history"],
} as const satisfies Record<FooterAppId, readonly string[]>;

export type FooterAppTabId =
  (typeof footerAppTabIds)[FooterAppId][number];

export const isFooterAppId = (value: string): value is FooterAppId =>
  (footerAppIds as readonly string[]).includes(value);

export const isFooterAppTabId = (
  appId: FooterAppId,
  value: string,
): value is FooterAppTabId =>
  (footerAppTabIds[appId] as readonly string[]).includes(value);

export const footerAppWorkspaceRoles = [
  "individual",
  "provider",
  "teacher",
  "student",
  "admin",
] as const;

export type FooterAppWorkspaceRole =
  (typeof footerAppWorkspaceRoles)[number];

export type FooterAppTone =
  | "indigo"
  | "violet"
  | "amber"
  | "rose"
  | "sky"
  | "emerald"
  | "slate";

export type FooterAppProviderState = "ready" | "unavailable";

export interface FooterAppProviderStatus {
  provider: string;
  configured: boolean;
  state: FooterAppProviderState;
  message: string;
}

export interface FooterAppMetric {
  label: string;
  value: string;
  detail: string;
  tone: FooterAppTone;
}

export interface FooterSavedItem {
  id: string;
  app_id: FooterAppId;
  tab_id: string;
  external_id: string;
  title: string;
  subtitle: string | null;
  image_url: string | null;
  metadata_json: string;
  created_at: string;
  updated_at: string;
}

export interface FooterAppPreference {
  app_id: FooterAppId;
  last_tab_id: string | null;
  preferences_json: string;
  updated_at: string;
}

export interface FooterVisualCard {
  id: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  image_url: string | null;
  badge: string | null;
  meta_primary: string | null;
  meta_secondary: string | null;
  saved: boolean;
}

export interface FooterChannelCard {
  id: string;
  name: string;
  category: string;
  description: string | null;
  logo_url: string | null;
  stream_url: string | null;
  saved: boolean;
}

export interface FooterStatusRow {
  id: string;
  title: string;
  subtitle: string | null;
  status: string;
  detail: string;
  amount_label: string | null;
  timestamp: string | null;
}

export interface MediaAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  movies: FooterVisualCard[];
  series: FooterVisualCard[];
  anime: FooterVisualCard[];
  channels: FooterChannelCard[];
  continue_watching: FooterVisualCard[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface StudioAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  canva: FooterVisualCard[];
  images: FooterVisualCard[];
  video: FooterVisualCard[];
  coder: FooterVisualCard[];
  office: FooterVisualCard[];
  recent_projects: FooterStatusRow[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface MarketAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  home: FooterVisualCard[];
  categories: FooterVisualCard[];
  deals: FooterVisualCard[];
  orders: FooterStatusRow[];
  cart: FooterStatusRow[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface FoodAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  restaurants: FooterVisualCard[];
  groceries: FooterVisualCard[];
  offers: FooterVisualCard[];
  orders: FooterStatusRow[];
  favorites: FooterVisualCard[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface BookingAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  stays: FooterVisualCard[];
  flights: FooterVisualCard[];
  cars: FooterVisualCard[];
  trips: FooterStatusRow[];
  saved: FooterVisualCard[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface ReligionAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  prayer: FooterVisualCard[];
  quran: FooterVisualCard[];
  duas: FooterVisualCard[];
  lectures: FooterVisualCard[];
  qibla: FooterStatusRow[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface SportAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  live: FooterVisualCard[];
  scores: FooterStatusRow[];
  teams: FooterVisualCard[];
  highlights: FooterVisualCard[];
  fitness: FooterStatusRow[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface WalletAppData {
  provider_status: FooterAppProviderStatus;
  metrics: FooterAppMetric[];
  featured: FooterVisualCard | null;
  overview: FooterVisualCard[];
  cards: FooterVisualCard[];
  bills: FooterStatusRow[];
  subscriptions: FooterStatusRow[];
  history: FooterStatusRow[];
  saved_items: FooterSavedItem[];
  preference: FooterAppPreference | null;
}

export interface FooterAppDataById {
  media: MediaAppData;
  studio: StudioAppData;
  market: MarketAppData;
  food: FoodAppData;
  booking: BookingAppData;
  religion: ReligionAppData;
  sport: SportAppData;
  wallet: WalletAppData;
}

export type FooterAppDataForId<TAppId extends FooterAppId> =
  FooterAppDataById[TAppId];

export interface FooterSavedItemInput {
  tab_id: string;
  external_id: string;
  title: string;
  subtitle?: string | null;
  image_url?: string | null;
  metadata_json?: string | null;
}

export interface FooterAppPreferenceInput {
  last_tab_id?: string | null;
  preferences_json?: string | null;
}

export interface FooterAppAccessContext {
  workspace_role: FooterAppWorkspaceRole;
  actor_role: string;
  user_id: string;
  school_id: string | null;
  individual_account_id: string | null;
}
