import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import apiClient from "./api-client";

interface AnalyticsMetadata {
  [key: string]: string | number | boolean | null;
}

export async function trackAnalyticsEvent(payload: {
  event_name:
    | "page_view"
    | "search.performed"
    | "upload.completed"
    | "message.sent"
    | "message.read"
    | "notification.opened"
    | "broadcast.sent"
    | "support.ticket_created"
    | "support.ticket_updated"
    | "call.started"
    | "call.joined"
    | "call.ended"
    | "quick_action.clicked";
  route?: string;
  entity_type?: string;
  entity_id?: string;
  metadata?: AnalyticsMetadata;
}): Promise<boolean> {
  try {
    await apiClient.post("/analytics/events", payload);
    return true;
  } catch (error) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("growyourneed:analytics-failed", {
          detail: {
            event_name: payload.event_name,
            route: payload.route ?? null,
            message:
              error instanceof Error
                ? error.message
                : "Analytics event tracking failed",
          },
        }),
      );
    }
    return false;
  }
}

export function usePageAnalytics(enabled = true) {
  const location = useLocation();

  useEffect(() => {
    if (!enabled) {
      return;
    }
    void trackAnalyticsEvent({
      event_name: "page_view",
      route: location.pathname,
    });
  }, [enabled, location.pathname]);
}

export function trackQuickAction(
  label: string,
  route: string,
  metadata: AnalyticsMetadata = {},
) {
  void trackAnalyticsEvent({
    event_name: "quick_action.clicked",
    route,
    entity_type: "quick_action",
    entity_id: label.toLowerCase().replace(/\s+/g, "-"),
    metadata: {
      label,
      ...metadata,
    },
  });
}
