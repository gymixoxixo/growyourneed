import {
  Bookmark,
  Car,
  Hotel,
  Plane,
  Route,
} from "lucide-react";
import { BookingAppIcon } from "../../../footer-apps/icons";
import {
  useFooterAppQuery,
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  BookingAppData,
  FooterSavedItem,
  FooterVisualCard,
} from "../../../types/footer-apps";
import { EmptyState, SectionCard, SectionHeader } from "../ui";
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

const savedToCard = (item: FooterSavedItem): FooterVisualCard => ({
  id: item.external_id,
  title: item.title,
  subtitle: item.subtitle,
  description: "Saved from your booking workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function BookingFooterAppView({ activeTab, runtime }: FooterAppViewProps) {
  const booking = useFooterAppQuery<BookingAppData>(runtime.apiRole, "booking");
  const saveItem = useSaveFooterAppItem(runtime.apiRole, "booking");
  const removeItem = useRemoveFooterAppItem(runtime.apiRole, "booking");
  const providerStatus = booking.data?.provider_status ?? null;
  const metrics = booking.data?.metrics ?? [];
  const savedItems = booking.data?.saved_items ?? [];

  const content =
    activeTab.id === "stays"
      ? booking.data?.stays ?? []
      : activeTab.id === "flights"
        ? booking.data?.flights ?? []
        : activeTab.id === "cars"
          ? booking.data?.cars ?? []
          : booking.data?.saved ?? [];

  const toggleSaved = async (card: FooterVisualCard) => {
    if (card.saved) {
      await removeItem.mutateAsync(card.id);
      return;
    }

    await saveItem.mutateAsync({
      tab_id: activeTab.id,
      external_id: card.id,
      title: card.title,
      subtitle: card.subtitle,
      image_url: card.image_url,
      metadata_json: JSON.stringify({
        badge: card.badge,
        meta_primary: card.meta_primary,
        meta_secondary: card.meta_secondary,
      }),
    });
  };

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-1 sm:px-2 md:px-4">
      <FooterAppProviderBanner providerStatus={providerStatus} />
      <FooterAppMetrics metrics={metrics} />

      {activeTab.id === "trips" ? null : (
        <FooterAppFeaturedCard
          title="Booking spotlight"
          description="The lead destination or reservation card for the current travel lane."
          card={booking.data?.featured ?? null}
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      {activeTab.id === "trips" ? (
        <FooterAppStatusSection
          title="Trips"
          subtitle="Trip timeline rows, reservations, and itinerary states from the connected provider."
          items={booking.data?.trips ?? []}
          emptyTitle="No trips yet"
          emptyDescription="Trips appear here once a booking provider is connected."
        />
      ) : (
        <FooterAppVisualSection
          title={activeTab.label}
          subtitle={activeTab.description}
          items={content}
          emptyTitle={`No ${activeTab.label.toLowerCase()} available yet`}
          emptyDescription="Connect a booking provider to load real travel inventory."
          onToggleSaved={(card) => {
            void toggleSaved(card);
          }}
        />
      )}

      <SectionCard>
        <SectionHeader
          title="Saved travel items"
          subtitle="Pinned travel cards remain attached to this workspace."
        />
        {savedItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {savedItems.map((item) => {
              const card = savedToCard(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    void toggleSaved(card);
                  }}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4 text-left transition hover:border-slate-200"
                >
                  <p className="text-sm font-black tracking-tight text-slate-900">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                    {item.tab_id}
                  </p>
                  {item.subtitle ? (
                    <p className="mt-2 text-sm text-slate-600">{item.subtitle}</p>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title="No saved travel items"
            description="Use the bookmark button on any travel card to keep it here."
          />
        )}
      </SectionCard>
    </div>
  );
}

export const bookingFooterAppConfig = (
  runtime: FooterAppRuntime,
): FooterAppConfig => {
  const baseRoute = `${runtime.routePrefix}/apps/booking`;

  return {
    id: "booking",
    icon: BookingAppIcon,
    eyebrow: "Booking Control Center",
    title: "Booking",
    description:
      "A route-backed travel surface for stays, flights, cars, trip timelines, and saved travel items.",
    tone: "sky",
    routeBase: baseRoute,
    settingsRoute: runtime.settingsRoute,
    runtime,
    tabs: [
      {
        id: "stays",
        label: "Stays",
        icon: Hotel,
        description:
          "Accommodation inventory and stay discovery from the connected provider.",
        route: `${baseRoute}/stays`,
      },
      {
        id: "flights",
        label: "Flights",
        icon: Plane,
        description:
          "Flight discovery and routing surfaces from the connected provider.",
        route: `${baseRoute}/flights`,
      },
      {
        id: "cars",
        label: "Cars",
        icon: Car,
        description:
          "Vehicle and transfer inventory exposed by the connected provider.",
        route: `${baseRoute}/cars`,
      },
      {
        id: "trips",
        label: "Trips",
        icon: Route,
        description:
          "Trip timeline rows and active reservation states from the connected provider.",
        route: `${baseRoute}/trips`,
      },
      {
        id: "saved",
        label: "Saved",
        icon: Bookmark,
        description: "Saved travel items pinned by the active workspace.",
        route: `${baseRoute}/saved`,
      },
    ],
    Component: (props) => <BookingFooterAppView {...props} runtime={runtime} />,
  };
};
