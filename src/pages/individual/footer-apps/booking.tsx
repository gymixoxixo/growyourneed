import {
  Bookmark,
  Car,
  Hotel,
  Plane,
  Route,
} from "lucide-react";
import { BookingAppIcon } from "../../../footer-apps/icons";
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
  description: "Saved from your booking workspace.",
  image_url: item.image_url,
  badge: "Saved",
  meta_primary: item.tab_id,
  meta_secondary: null,
  saved: true,
});

function BookingFooterAppView({
  activeTab,
  runtime,
  selectedSavedItemId,
}: FooterAppViewProps) {
  const booking = useFooterAppQuery(runtime.apiRole, "booking");
  const savedActions = useFooterSavedItemActions({
    role: runtime.apiRole,
    appId: "booking",
    activeTabId: activeTab.id,
  });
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

  if (booking.isLoading || booking.isError) {
    return (
      <FooterAppQueryState
        isLoading={booking.isLoading}
        isError={booking.isError}
        onRetry={() => {
          void booking.refetch();
        }}
        title="Booking is unavailable"
        description="We couldn't load your booking footer app right now."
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

      {activeTab.id === "trips" ? null : (
        <FooterAppFeaturedCard
          title="Booking spotlight"
          description="The lead destination or reservation card for the current travel lane."
          card={booking.data?.featured ?? null}
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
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
          onToggleSaved={savedActions.toggleSaved}
          savedActionState={savedActions.actionState}
        />
      )}

      <FooterAppSavedItemsSection
        title="Saved travel items"
        subtitle="Pinned travel cards remain attached to this workspace."
        items={savedItems}
        emptyTitle="No saved travel items"
        emptyDescription="Use the bookmark button on a travel card to keep it here."
        toCard={savedToCard}
        onToggleSaved={savedActions.toggleSaved}
        savedActionState={savedActions.actionState}
        selectedItemId={selectedSavedItemId}
      />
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
