import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import type {
  IndividualDigitalTwinData,
  IndividualTwinPrediction,
  IndividualTwinRecommendation,
  IndividualTwinScore,
  IndividualTwinScoreStatus,
  IndividualTwinSignals,
  IndividualTwinTimelineItem,
  IndividualTwinTodayItem,
} from "../../../shared/individual-digital-twin";

interface CountRow {
  count: number;
}

interface SumRow {
  total: number | null;
}

interface HourCountRow {
  hour: string | null;
  count: number;
}

interface IndividualAccountExistsRow {
  id: string;
}

const router = Router();

type SqlParam = string | number | null;

const clampScore = (value: number) =>
  Math.max(0, Math.min(100, Math.round(value)));

const getCount = (sql: string, params: SqlParam[]) =>
  (
    db.prepare(sql).get(...params) as CountRow | undefined
  )?.count ?? 0;

const getSum = (sql: string, params: SqlParam[]) =>
  (
    db.prepare(sql).get(...params) as SumRow | undefined
  )?.total ?? 0;

const scoreFromCount = (count: number, target: number) =>
  target <= 0 ? 0 : clampScore((count / target) * 100);

const getScoreStatus = (value: number): IndividualTwinScoreStatus => {
  if (value >= 80) return "strong";
  if (value >= 55) return "steady";
  if (value >= 30) return "attention";
  return "critical";
};

const getRiskStatus = (value: number): IndividualTwinScoreStatus => {
  if (value >= 70) return "critical";
  if (value >= 45) return "attention";
  if (value >= 25) return "steady";
  return "strong";
};

const formatHour = (hour: number) => {
  const normalizedHour = ((hour % 24) + 24) % 24;
  const suffix = normalizedHour >= 12 ? "PM" : "AM";
  const displayHour = normalizedHour % 12 || 12;
  return `${displayHour}:00 ${suffix}`;
};

const formatHourWindow = (hour: string | null) => {
  if (!hour) {
    return "Not enough activity";
  }

  const startHour = Number.parseInt(hour, 10);
  if (!Number.isFinite(startHour)) {
    return "Not enough activity";
  }

  return `${formatHour(startHour)} - ${formatHour(startHour + 2)}`;
};

const buildScores = (signals: IndividualTwinSignals): IndividualTwinScore[] => {
  const activityScore =
    scoreFromCount(signals.audit_events_7d, 18) * 0.45 +
    scoreFromCount(signals.active_days_7d, 5) * 0.35 +
    scoreFromCount(signals.analytics_events_30d, 40) * 0.2;
  const aiScore =
    scoreFromCount(signals.conversations_updated_7d, 4) * 0.55 +
    scoreFromCount(signals.chat_messages_7d, 12) * 0.45;
  const knowledgeScore =
    scoreFromCount(signals.documents_total, 12) * 0.35 +
    scoreFromCount(signals.documents_updated_7d, 4) * 0.2 +
    scoreFromCount(signals.training_sources_total, 5) * 0.25 +
    scoreFromCount(signals.training_jobs_completed, 2) * 0.2;
  const supportPenalty = Math.min(25, signals.open_support_tickets * 8);
  const notificationPenalty = Math.min(20, signals.unread_notifications * 4);
  const financeScore =
    signals.finance_invoices_total === 0
      ? 55
      : scoreFromCount(signals.finance_invoices_paid_30d, 3) * 0.55 +
        (signals.finance_outstanding_total > 0 ? 35 : 100) * 0.45;

  const focus = clampScore(
    activityScore * 0.45 +
      aiScore * 0.25 +
      scoreFromCount(signals.active_days_7d, 5) * 0.3 -
      notificationPenalty,
  );
  const growth = clampScore(knowledgeScore * 0.65 + aiScore * 0.35);
  const consistency = clampScore(
    scoreFromCount(signals.active_days_7d, 7) * 0.7 +
      scoreFromCount(signals.audit_events_30d, 35) * 0.3,
  );
  const achievement = clampScore(
    scoreFromCount(signals.training_jobs_completed, 2) * 0.28 +
      scoreFromCount(signals.resolved_support_tickets_30d, 2) * 0.18 +
      scoreFromCount(signals.finance_invoices_paid_30d, 3) * 0.22 +
      scoreFromCount(signals.documents_total, 10) * 0.32 -
      supportPenalty,
  );
  const engagement = clampScore(
    activityScore * 0.35 +
      aiScore * 0.25 +
      knowledgeScore * 0.2 +
      financeScore * 0.2 -
      notificationPenalty * 0.4,
  );

  const scores: IndividualTwinScore[] = [
    {
      id: "focus",
      label: "Focus Score",
      value: focus,
      status: getScoreStatus(focus),
      description: "Recent activity consistency with notification drag removed.",
      drivers: [
        `${signals.active_days_7d} active days in the last 7 days`,
        `${signals.audit_events_7d} tracked workspace events this week`,
        `${signals.unread_notifications} unread notifications`,
      ],
    },
    {
      id: "growth",
      label: "Growth Score",
      value: growth,
      status: getScoreStatus(growth),
      description: "Knowledge, training, document, and AI-assistant momentum.",
      drivers: [
        `${signals.documents_total} documents in the workspace`,
        `${signals.training_sources_total} training sources`,
        `${signals.conversations_updated_7d} AI conversations updated this week`,
      ],
    },
    {
      id: "consistency",
      label: "Consistency Score",
      value: consistency,
      status: getScoreStatus(consistency),
      description: "How evenly recent activity is distributed across the week.",
      drivers: [
        `${signals.active_days_7d} active days`,
        `${signals.audit_events_30d} audit events over 30 days`,
      ],
    },
    {
      id: "achievement",
      label: "Achievement Score",
      value: achievement,
      status: getScoreStatus(achievement),
      description: "Completed training, resolved support, paid invoices, and workspace assets.",
      drivers: [
        `${signals.training_jobs_completed} completed training jobs`,
        `${signals.resolved_support_tickets_30d} support tickets resolved in 30 days`,
        `${signals.finance_invoices_paid_30d} invoices paid in 30 days`,
      ],
    },
    {
      id: "engagement",
      label: "Engagement Score",
      value: engagement,
      status: getScoreStatus(engagement),
      description: "Overall product engagement across AI, knowledge, finance, and workspace events.",
      drivers: [
        `${signals.analytics_events_30d} analytics events`,
        `${signals.chat_messages_7d} recent AI messages`,
        `${signals.finance_invoices_total} finance invoices`,
      ],
    },
  ];

  return scores;
};

const findScore = (scores: IndividualTwinScore[], id: IndividualTwinScore["id"]) =>
  scores.find((score) => score.id === id)?.value ?? 0;

const buildPredictions = (
  signals: IndividualTwinSignals,
  scores: IndividualTwinScore[],
  bestHour: HourCountRow | null,
): IndividualTwinPrediction[] => {
  const focus = findScore(scores, "focus");
  const growth = findScore(scores, "growth");
  const consistency = findScore(scores, "consistency");
  const achievement = findScore(scores, "achievement");
  const engagement = findScore(scores, "engagement");
  const dropoutRisk = clampScore(
    100 - (focus * 0.25 + consistency * 0.3 + engagement * 0.3 + growth * 0.15),
  );
  const goalProbability = clampScore(
    growth * 0.3 + consistency * 0.3 + achievement * 0.25 + focus * 0.15,
  );
  const bestLearningConfidence = bestHour
    ? clampScore((bestHour.count / Math.max(1, signals.audit_events_30d)) * 100)
    : 0;

  return [
    {
      id: "dropout_risk",
      label: "Dropout Risk",
      value: `${dropoutRisk}%`,
      score: dropoutRisk,
      unit: "percent",
      status: getRiskStatus(dropoutRisk),
      description: "Risk estimate based on recent activity, consistency, and engagement decay.",
      basis: [
        `${signals.active_days_7d} active days this week`,
        `${signals.audit_events_30d} events in 30 days`,
        `${signals.conversations_updated_7d} recent AI conversations`,
      ],
    },
    {
      id: "goal_completion_probability",
      label: "Goal Completion Probability",
      value: `${goalProbability}%`,
      score: goalProbability,
      unit: "percent",
      status: getScoreStatus(goalProbability),
      description:
        "Estimated from current workspace progress signals until dedicated individual goals are introduced.",
      basis: [
        `${signals.training_jobs_completed} completed training jobs`,
        `${signals.documents_updated_7d} documents updated this week`,
        `${signals.resolved_support_tickets_30d} tickets resolved in 30 days`,
      ],
    },
    {
      id: "best_learning_time",
      label: "Best Learning Time",
      value: formatHourWindow(bestHour?.hour ?? null),
      score: bestLearningConfidence,
      unit: "time_window",
      status: getScoreStatus(bestLearningConfidence),
      description: "Most active observed workspace time window from audit activity.",
      basis: bestHour
        ? [`${bestHour.count} events clustered in this hour`]
        : ["No activity cluster is available yet"],
    },
  ];
};

const buildRecommendations = (
  signals: IndividualTwinSignals,
): IndividualTwinRecommendation[] => {
  const recommendations: IndividualTwinRecommendation[] = [];

  if (signals.open_support_tickets > 0) {
    recommendations.push({
      id: "resolve-open-support",
      title: "Close the open support loop",
      description: "Review support tickets that are still open or in progress.",
      priority: "high",
      category: "support",
      route: "/i/support/tickets",
      action_label: "Open support",
      reason: `${signals.open_support_tickets} support tickets need attention`,
    });
  }

  if (signals.unread_notifications > 0) {
    recommendations.push({
      id: "clear-notifications",
      title: "Clear unread workspace alerts",
      description: "Process unread notifications before they hide important account changes.",
      priority: signals.unread_notifications >= 5 ? "high" : "medium",
      category: "engagement",
      route: "/i/home/notifications",
      action_label: "Review alerts",
      reason: `${signals.unread_notifications} unread notifications`,
    });
  }

  if (signals.documents_total === 0 || signals.documents_updated_7d === 0) {
    recommendations.push({
      id: "refresh-knowledge-library",
      title: "Refresh the knowledge vault",
      description: "Upload or update a document so the assistant has current context.",
      priority: signals.documents_total === 0 ? "high" : "medium",
      category: "knowledge",
      route: "/i/documents/uploads",
      action_label: "Add knowledge",
      reason:
        signals.documents_total === 0
          ? "No documents are available yet"
          : "No documents were updated this week",
    });
  }

  if (signals.training_sources_total === 0) {
    recommendations.push({
      id: "train-assistant-source",
      title: "Add a training source",
      description: "Teach the assistant a policy, note, or Q&A pair from the Knowledge tab.",
      priority: "medium",
      category: "ai",
      route: "/i/assistant/knowledge",
      action_label: "Train assistant",
      reason: "No manual training sources are active",
    });
  }

  if (signals.conversations_updated_7d === 0) {
    recommendations.push({
      id: "start-ai-review",
      title: "Run an AI workspace review",
      description: "Ask the assistant to summarize priorities from your documents and activity.",
      priority: "medium",
      category: "ai",
      route: "/i/assistant/chat",
      action_label: "Open assistant",
      reason: "No AI conversations were updated this week",
    });
  }

  if (signals.finance_outstanding_total > 0) {
    recommendations.push({
      id: "review-finance-outstanding",
      title: "Review outstanding finance work",
      description: "Check draft or sent invoices and follow up on balances.",
      priority: "medium",
      category: "finance",
      route: "/i/finance/invoices",
      action_label: "Open invoices",
      reason: `${signals.finance_outstanding_total.toFixed(2)} remains outstanding`,
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      id: "maintain-momentum",
      title: "Maintain current momentum",
      description: "Your core workspace signals are healthy. Add one new document or training source to keep improving AI context.",
      priority: "low",
      category: "engagement",
      route: "/i/documents/uploads",
      action_label: "Add context",
      reason: "No critical blockers found in current digital twin signals",
    });
  }

  return recommendations.slice(0, 6);
};

const buildTodayItems = (
  signals: IndividualTwinSignals,
): IndividualTwinTodayItem[] => {
  const items: IndividualTwinTodayItem[] = [];

  if (signals.unread_notifications > 0) {
    items.push({
      id: "today-notifications",
      title: "Review notifications",
      description: "Start by clearing account and system alerts.",
      metric_label: "Unread",
      metric_value: String(signals.unread_notifications),
      route: "/i/home/notifications",
      priority: signals.unread_notifications >= 5 ? "high" : "medium",
    });
  }

  if (signals.open_support_tickets > 0) {
    items.push({
      id: "today-support",
      title: "Check support tickets",
      description: "Resolve or update requests that are still open.",
      metric_label: "Open",
      metric_value: String(signals.open_support_tickets),
      route: "/i/support/tickets",
      priority: "high",
    });
  }

  if (signals.documents_updated_7d === 0) {
    items.push({
      id: "today-knowledge",
      title: "Update knowledge",
      description: "Add a fresh note or upload a file to improve AI context.",
      metric_label: "Updated 7d",
      metric_value: "0",
      route: "/i/documents/uploads",
      priority: signals.documents_total === 0 ? "high" : "medium",
    });
  }

  if (signals.conversations_updated_7d === 0) {
    items.push({
      id: "today-assistant",
      title: "Ask the assistant",
      description: "Generate a summary or next-action list from current workspace data.",
      metric_label: "Chats 7d",
      metric_value: "0",
      route: "/i/assistant/chat",
      priority: "medium",
    });
  }

  if (signals.finance_outstanding_total > 0) {
    items.push({
      id: "today-finance",
      title: "Review invoices",
      description: "Look at balances that still need follow-up.",
      metric_label: "Outstanding",
      metric_value: signals.finance_outstanding_total.toFixed(2),
      route: "/i/finance/invoices",
      priority: "medium",
    });
  }

  if (items.length === 0) {
    items.push({
      id: "today-maintain",
      title: "Keep building context",
      description: "Your active signals are clear. Add one useful knowledge update today.",
      metric_label: "Active days",
      metric_value: String(signals.active_days_7d),
      route: "/i/documents/uploads",
      priority: "low",
    });
  }

  return items.slice(0, 5);
};

const readSignals = (accountId: string, userId: string): IndividualTwinSignals => ({
  active_days_7d: getCount(
    `SELECT COUNT(*) AS count
     FROM (
       SELECT DATE(created_at) AS active_day
       FROM audit_logs
       WHERE individual_account_id = ?
         AND created_at >= datetime('now', '-6 days')
       GROUP BY DATE(created_at)
     )`,
    [accountId],
  ),
  audit_events_7d: getCount(
    `SELECT COUNT(*) AS count
     FROM audit_logs
     WHERE individual_account_id = ?
       AND created_at >= datetime('now', '-7 days')`,
    [accountId],
  ),
  audit_events_30d: getCount(
    `SELECT COUNT(*) AS count
     FROM audit_logs
     WHERE individual_account_id = ?
       AND created_at >= datetime('now', '-30 days')`,
    [accountId],
  ),
  analytics_events_30d: getCount(
    `SELECT COUNT(*) AS count
     FROM analytics_events
     WHERE individual_account_id = ?
       AND created_at >= datetime('now', '-30 days')`,
    [accountId],
  ),
  documents_total: getCount(
    `SELECT COUNT(*) AS count
     FROM documents
     WHERE individual_account_id = ?`,
    [accountId],
  ),
  documents_updated_7d: getCount(
    `SELECT COUNT(*) AS count
     FROM documents
     WHERE individual_account_id = ?
       AND updated_at >= datetime('now', '-7 days')`,
    [accountId],
  ),
  conversations_total: getCount(
    `SELECT COUNT(*) AS count
     FROM conversations
     WHERE individual_account_id = ?
       AND user_id = ?`,
    [accountId, userId],
  ),
  conversations_updated_7d: getCount(
    `SELECT COUNT(*) AS count
     FROM conversations
     WHERE individual_account_id = ?
       AND user_id = ?
       AND updated_at >= datetime('now', '-7 days')`,
    [accountId, userId],
  ),
  chat_messages_7d: getCount(
    `SELECT COUNT(*) AS count
     FROM chat_messages
     WHERE individual_account_id = ?
       AND created_at >= datetime('now', '-7 days')`,
    [accountId],
  ),
  training_sources_total: getCount(
    `SELECT COUNT(*) AS count
     FROM training_sources
     WHERE individual_account_id = ?
       AND status = 'active'`,
    [accountId],
  ),
  training_jobs_total: getCount(
    `SELECT COUNT(*) AS count
     FROM training_jobs
     WHERE individual_account_id = ?`,
    [accountId],
  ),
  training_jobs_completed: getCount(
    `SELECT COUNT(*) AS count
     FROM training_jobs
     WHERE individual_account_id = ?
       AND status = 'completed'`,
    [accountId],
  ),
  open_support_tickets: getCount(
    `SELECT COUNT(*) AS count
     FROM support_tickets
     WHERE individual_account_id = ?
       AND status IN ('open', 'in-progress')`,
    [accountId],
  ),
  resolved_support_tickets_30d: getCount(
    `SELECT COUNT(*) AS count
     FROM support_tickets
     WHERE individual_account_id = ?
       AND status IN ('resolved', 'closed')
       AND updated_at >= datetime('now', '-30 days')`,
    [accountId],
  ),
  unread_notifications: getCount(
    `SELECT COUNT(*) AS count
     FROM notifications
     WHERE individual_account_id = ?
       AND (user_id = ? OR user_id IS NULL)
       AND read = 0`,
    [accountId, userId],
  ),
  finance_invoices_total: getCount(
    `SELECT COUNT(*) AS count
     FROM finance_invoices
     WHERE individual_account_id = ?`,
    [accountId],
  ),
  finance_invoices_paid_30d: getCount(
    `SELECT COUNT(*) AS count
     FROM finance_invoices
     WHERE individual_account_id = ?
       AND status = 'paid'
       AND updated_at >= datetime('now', '-30 days')`,
    [accountId],
  ),
  finance_outstanding_total: getSum(
    `SELECT COALESCE(
       SUM(
         CASE
           WHEN balances.balance_due > 0 THEN balances.balance_due
           ELSE 0
         END
       ),
       0
     ) AS total
     FROM (
       SELECT
         COALESCE(i.total_amount, 0) -
           COALESCE(
             SUM(
               CASE
                 WHEN p.entry_type = 'refund' THEN -p.amount
                 ELSE p.amount
               END
             ),
             0
           ) AS balance_due
       FROM finance_invoices i
       LEFT JOIN finance_invoice_payments p
         ON p.invoice_id = i.id
        AND p.individual_account_id = i.individual_account_id
       WHERE i.individual_account_id = ?
         AND i.status NOT IN ('paid', 'cancelled')
       GROUP BY i.id, i.total_amount
     ) balances`,
    [accountId],
  ),
});

const readBestHour = (accountId: string) =>
  db
    .prepare(
      `SELECT
         strftime('%H', created_at) AS hour,
         COUNT(*) AS count
       FROM audit_logs
       WHERE individual_account_id = ?
         AND created_at >= datetime('now', '-30 days')
       GROUP BY strftime('%H', created_at)
       ORDER BY count DESC, hour ASC
       LIMIT 1`,
    )
    .get(accountId) as HourCountRow | undefined;

const readTimeline = (accountId: string): IndividualTwinTimelineItem[] =>
  db
    .prepare(
      `SELECT
         id,
         action,
         entity_type,
         entity_id,
         details,
         created_at
       FROM audit_logs
       WHERE individual_account_id = ?
       ORDER BY created_at DESC
       LIMIT 16`,
    )
    .all(accountId) as IndividualTwinTimelineItem[];

router.get(
  "/digital-twin",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = getIndividualAccountById(accountId) as
      | IndividualAccountExistsRow
      | undefined;
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const signals = readSignals(accountId, req.user.id);
    const scores = buildScores(signals);
    const bestHour = readBestHour(accountId) ?? null;
    const data: IndividualDigitalTwinData = {
      generated_at: new Date().toISOString(),
      window_days: 30,
      signals,
      scores,
      predictions: buildPredictions(signals, scores, bestHour),
      recommendations: buildRecommendations(signals),
      today: buildTodayItems(signals),
      timeline: readTimeline(accountId),
    };

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
