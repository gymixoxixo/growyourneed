import { v4 as uuidv4 } from "uuid";
import db from "../db";
import type {
  AnalyticsEventRecord,
  AnalyticsEventRequest,
  ProviderEngagementMetrics,
} from "../../shared/platform";

interface TrackAnalyticsEventInput extends AnalyticsEventRequest {
  user_id?: string | null;
  school_id?: string | null;
  individual_account_id?: string | null;
  session_id?: string | null;
}

type AnalyticsValue = string | number | boolean | null;

const sanitizeMetadata = (
  metadata: Record<string, AnalyticsValue> | undefined,
): Record<string, AnalyticsValue> => {
  if (!metadata) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => {
      return (
        value === null ||
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      );
    }),
  );
};

export const trackAnalyticsEvent = (
  input: TrackAnalyticsEventInput,
): AnalyticsEventRecord => {
  const id = uuidv4();
  const metadata = sanitizeMetadata(input.metadata);
  let created:
    | {
        id: string;
        event_name: AnalyticsEventRecord["event_name"];
        event_source: AnalyticsEventRecord["event_source"];
        user_id: string | null;
        school_id: string | null;
        individual_account_id: string | null;
        session_id: string | null;
        route: string | null;
        entity_type: string | null;
        entity_id: string | null;
        metadata_json: string;
        created_at: string;
      }
    | undefined;

  try {
    db.prepare(
      `INSERT INTO analytics_events (
         id,
         event_name,
         event_source,
         user_id,
         school_id,
         individual_account_id,
         session_id,
         route,
         entity_type,
         entity_id,
         metadata_json
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      input.event_name,
      input.event_source ?? "web",
      input.user_id ?? null,
      input.school_id ?? null,
      input.individual_account_id ?? null,
      input.session_id ?? null,
      input.route ?? null,
      input.entity_type ?? null,
      input.entity_id ?? null,
      JSON.stringify(metadata),
    );

    created = db
      .prepare(
        `SELECT
           id,
           event_name,
           event_source,
           user_id,
           school_id,
           individual_account_id,
           session_id,
           route,
           entity_type,
           entity_id,
           metadata_json,
           created_at
         FROM analytics_events
         WHERE id = ?`,
      )
      .get(id) as
      | {
          id: string;
          event_name: AnalyticsEventRecord["event_name"];
          event_source: AnalyticsEventRecord["event_source"];
          user_id: string | null;
          school_id: string | null;
          individual_account_id: string | null;
          session_id: string | null;
          route: string | null;
          entity_type: string | null;
          entity_id: string | null;
          metadata_json: string;
          created_at: string;
        }
      | undefined;
  } catch (error) {
    console.warn("[analytics.trackAnalyticsEvent] persistence skipped:", error);
  }

  return {
    id,
    event_name: created?.event_name ?? input.event_name,
    event_source: created?.event_source ?? (input.event_source ?? "web"),
    user_id: created?.user_id ?? (input.user_id ?? null),
    school_id: created?.school_id ?? (input.school_id ?? null),
    individual_account_id:
      created?.individual_account_id ?? (input.individual_account_id ?? null),
    session_id: created?.session_id ?? (input.session_id ?? null),
    route: created?.route ?? (input.route ?? undefined),
    entity_type: created?.entity_type ?? (input.entity_type ?? undefined),
    entity_id: created?.entity_id ?? (input.entity_id ?? undefined),
    metadata: created
      ? (JSON.parse(created.metadata_json || "{}") as Record<
          string,
          AnalyticsValue
        >)
      : metadata,
    created_at: created?.created_at ?? new Date().toISOString(),
  };
};

export const getProviderEngagementMetrics = (): ProviderEngagementMetrics => {
  const last30Rows = db
    .prepare(
      `SELECT event_name, COUNT(*) as count
       FROM analytics_events
       WHERE created_at >= datetime('now', '-30 days')
       GROUP BY event_name`,
    )
    .all() as Array<{ event_name: string; count: number }>;
  const countMap = new Map(last30Rows.map((row) => [row.event_name, Number(row.count)]));

  const activeUsers =
    (
      db
        .prepare(
          `SELECT COUNT(DISTINCT user_id) as count
           FROM analytics_events
           WHERE created_at >= datetime('now', '-30 days')
             AND user_id IS NOT NULL`,
        )
        .get() as { count: number } | undefined
    )?.count ?? 0;

  const activeSessions =
    (
      db
        .prepare(
          `SELECT COUNT(DISTINCT session_id) as count
           FROM analytics_events
           WHERE created_at >= datetime('now', '-30 days')
             AND session_id IS NOT NULL`,
        )
        .get() as { count: number } | undefined
    )?.count ?? 0;

  const byRole = db
    .prepare(
      `SELECT
         u.role as role,
         COUNT(DISTINCT ae.user_id) as users,
         SUM(CASE WHEN ae.event_name = 'page_view' THEN 1 ELSE 0 END) as page_views,
         SUM(CASE WHEN ae.event_name = 'message.sent' THEN 1 ELSE 0 END) as messages_sent,
         SUM(CASE WHEN ae.event_name = 'upload.completed' THEN 1 ELSE 0 END) as uploads
       FROM analytics_events ae
       JOIN users u ON u.id = ae.user_id
       WHERE ae.created_at >= datetime('now', '-30 days')
       GROUP BY u.role
       ORDER BY page_views DESC, users DESC`,
    )
    .all() as Array<{
    role: string;
    users: number;
    page_views: number;
    messages_sent: number;
    uploads: number;
  }>;

  return {
    last_30_days: {
      page_views: countMap.get("page_view") ?? 0,
      searches: countMap.get("search.performed") ?? 0,
      uploads: countMap.get("upload.completed") ?? 0,
      messages_sent: countMap.get("message.sent") ?? 0,
      notifications_opened: countMap.get("notification.opened") ?? 0,
      broadcasts_sent: countMap.get("broadcast.sent") ?? 0,
      support_updates:
        (countMap.get("support.ticket_created") ?? 0) +
        (countMap.get("support.ticket_updated") ?? 0),
      calls_started: countMap.get("call.started") ?? 0,
      active_users: activeUsers,
      active_sessions: activeSessions,
    },
    by_role: byRole,
  };
};
