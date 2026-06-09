import { v4 as uuidv4 } from "uuid";
import type {
  AnalyticsEventRecord,
  AnalyticsEventRequest,
  ProviderEngagementMetrics,
} from "../../shared/platform";
import { qAll, qGet, qRun } from "../db-query";
import logger from "../utils/logger";

interface TrackAnalyticsEventInput extends AnalyticsEventRequest {
  user_id?: string | null;
  school_id?: string | null;
  individual_account_id?: string | null;
  session_id?: string | null;
}

type AnalyticsValue = string | number | boolean | null;
type NumericRowValue = string | number | null;

interface AnalyticsEventRow {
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

interface AnalyticsEventCountRow {
  event_name: string;
  count: NumericRowValue;
}

interface CountStorageRow {
  count: NumericRowValue;
}

interface ProviderEngagementByRoleRow {
  role: string;
  users: NumericRowValue;
  page_views: NumericRowValue;
  messages_sent: NumericRowValue;
  uploads: NumericRowValue;
}

const toFiniteNumber = (value: NumericRowValue | undefined): number => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatUtcSqlTimestamp = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  const seconds = String(date.getUTCSeconds()).padStart(2, "0");
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

const getProviderEngagementWindowStart = () =>
  formatUtcSqlTimestamp(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));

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

const mapAnalyticsEventRow = (row: AnalyticsEventRow): AnalyticsEventRecord => ({
  id: row.id,
  event_name: row.event_name,
  event_source: row.event_source,
  user_id: row.user_id,
  school_id: row.school_id,
  individual_account_id: row.individual_account_id,
  session_id: row.session_id,
  route: row.route ?? undefined,
  entity_type: row.entity_type ?? undefined,
  entity_id: row.entity_id ?? undefined,
  metadata: JSON.parse(row.metadata_json || "{}") as Record<string, AnalyticsValue>,
  created_at: row.created_at,
});

const buildUnpersistedAnalyticsEvent = (
  input: TrackAnalyticsEventInput,
  id: string,
  metadata: Record<string, AnalyticsValue>,
): AnalyticsEventRecord => ({
  id,
  event_name: input.event_name,
  event_source: input.event_source ?? "web",
  user_id: input.user_id ?? null,
  school_id: input.school_id ?? null,
  individual_account_id: input.individual_account_id ?? null,
  session_id: input.session_id ?? null,
  route: input.route,
  entity_type: input.entity_type,
  entity_id: input.entity_id,
  metadata,
  created_at: new Date().toISOString(),
});

const insertAnalyticsEvent = async (
  input: TrackAnalyticsEventInput,
  id: string,
  metadata: Record<string, AnalyticsValue>,
) => {
  await qRun(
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
    [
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
    ],
  );
};

const readAnalyticsEvent = (id: string) =>
  qGet<AnalyticsEventRow>(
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
    [id],
  );

export const recordAnalyticsEvent = async (
  input: TrackAnalyticsEventInput,
): Promise<AnalyticsEventRecord> => {
  const id = uuidv4();
  const metadata = sanitizeMetadata(input.metadata);

  await insertAnalyticsEvent(input, id, metadata);

  const created = await readAnalyticsEvent(id);
  if (!created) {
    throw new Error("Analytics event was not persisted");
  }

  return mapAnalyticsEventRow(created);
};

export const trackAnalyticsEvent = async (
  input: TrackAnalyticsEventInput,
): Promise<AnalyticsEventRecord> => {
  const id = uuidv4();
  const metadata = sanitizeMetadata(input.metadata);

  try {
    await insertAnalyticsEvent(input, id, metadata);
    const created = await readAnalyticsEvent(id);
    if (created) {
      return mapAnalyticsEventRow(created);
    }
    logger.warn("Analytics event insert completed without a readable row", {
      event_name: input.event_name,
      user_id: input.user_id ?? null,
      school_id: input.school_id ?? null,
      individual_account_id: input.individual_account_id ?? null,
    });
  } catch (error) {
    logger.warn("Analytics event persistence skipped", {
      event_name: input.event_name,
      user_id: input.user_id ?? null,
      school_id: input.school_id ?? null,
      individual_account_id: input.individual_account_id ?? null,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return buildUnpersistedAnalyticsEvent(input, id, metadata);
};

export const getProviderEngagementMetrics = async (): Promise<ProviderEngagementMetrics> => {
  const windowStart = getProviderEngagementWindowStart();
  const [last30Rows, activeUsersRow, activeSessionsRow, byRoleRows] = await Promise.all([
    qAll<AnalyticsEventCountRow>(
      `SELECT event_name, COUNT(*) as count
       FROM analytics_events
       WHERE created_at >= ?
       GROUP BY event_name`,
      [windowStart],
    ),
    qGet<CountStorageRow>(
      `SELECT COUNT(DISTINCT user_id) as count
       FROM analytics_events
       WHERE created_at >= ?
         AND user_id IS NOT NULL`,
      [windowStart],
    ),
    qGet<CountStorageRow>(
      `SELECT COUNT(DISTINCT session_id) as count
       FROM analytics_events
       WHERE created_at >= ?
         AND session_id IS NOT NULL`,
      [windowStart],
    ),
    qAll<ProviderEngagementByRoleRow>(
      `SELECT
         u.role as role,
         COUNT(DISTINCT ae.user_id) as users,
         COALESCE(SUM(CASE WHEN ae.event_name = 'page_view' THEN 1 ELSE 0 END), 0) as page_views,
         COALESCE(SUM(CASE WHEN ae.event_name = 'message.sent' THEN 1 ELSE 0 END), 0) as messages_sent,
         COALESCE(SUM(CASE WHEN ae.event_name = 'upload.completed' THEN 1 ELSE 0 END), 0) as uploads
       FROM analytics_events ae
       JOIN users u ON u.id = ae.user_id
       WHERE ae.created_at >= ?
       GROUP BY u.role
       ORDER BY page_views DESC, users DESC`,
      [windowStart],
    ),
  ]);
  const countMap = new Map(last30Rows.map((row) => [row.event_name, toFiniteNumber(row.count)]));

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
      active_users: toFiniteNumber(activeUsersRow?.count),
      active_sessions: toFiniteNumber(activeSessionsRow?.count),
    },
    by_role: byRoleRows.map((row) => ({
      role: row.role,
      users: toFiniteNumber(row.users),
      page_views: toFiniteNumber(row.page_views),
      messages_sent: toFiniteNumber(row.messages_sent),
      uploads: toFiniteNumber(row.uploads),
    })),
  };
};
