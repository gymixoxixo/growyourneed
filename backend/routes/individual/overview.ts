import { type Response, Router } from "express";
import { qAll, qGet } from "../../db-query";
import type { AuthRequest } from "../../middleware/auth";
import type { IndividualAccountRow, IndividualActivityRow } from "../../types/individual";
import { AppError, catchAsync } from "../../utils/error-handler";
import { getIndividualAccountById } from "../../utils/ownership";
import { parseDatabaseTimestampMs } from "../../utils/timestamps";

interface CountRow {
  count: number | string | null;
}

interface CreatedAtRow {
  created_at: string | null;
}

const router = Router();

const getAccount = async (accountId: string) =>
  (await getIndividualAccountById(accountId)) as IndividualAccountRow | undefined;

const toFiniteNumber = (value: CountRow["count"] | undefined) => {
  if (value == null) {
    return 0;
  }

  const numeric = typeof value === "number" ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const getCount = async (sql: string, params: Array<string | number>) => {
  const row = await qGet<CountRow>(sql, params);
  return toFiniteNumber(row?.count);
};

const getDaysSince = (value: string | null | undefined) => {
  const timestampMs = parseDatabaseTimestampMs(value);
  if (timestampMs === null) {
    return 0;
  }

  return Math.max(0, Math.floor((Date.now() - timestampMs) / 86_400_000));
};

router.get(
  "/overview",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = await getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const [
      documentCount,
      openTicketCount,
      unreadNotifications,
      conversationCount,
      trainingSourceCount,
      userCreatedAt,
      recentActivity,
    ] = await Promise.all([
      getCount("SELECT COUNT(*) AS count FROM documents WHERE individual_account_id = ?", [
        accountId,
      ]),
      getCount(
        "SELECT COUNT(*) AS count FROM support_tickets WHERE individual_account_id = ? AND status IN ('open', 'in-progress')",
        [accountId],
      ),
      getCount(
        "SELECT COUNT(*) AS count FROM notifications WHERE individual_account_id = ? AND (user_id = ? OR user_id IS NULL) AND read = 0",
        [accountId, req.user.id],
      ),
      getCount(
        "SELECT COUNT(*) AS count FROM conversations WHERE individual_account_id = ? AND user_id = ?",
        [accountId, req.user.id],
      ),
      getCount("SELECT COUNT(*) AS count FROM training_sources WHERE individual_account_id = ?", [
        accountId,
      ]),
      qGet<CreatedAtRow>("SELECT created_at FROM users WHERE id = ?", [req.user.id]),
      qAll<IndividualActivityRow>(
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
         LIMIT 12`,
        [accountId],
      ),
    ]);

    res.json({
      status: "success",
      data: {
        account,
        member_since: {
          created_at: account.created_at,
          days: getDaysSince(userCreatedAt?.created_at ?? account.created_at),
        },
        counts: {
          documents: documentCount,
          open_tickets: openTicketCount,
          unread_notifications: unreadNotifications,
          ai_conversations: conversationCount,
          training_sources: trainingSourceCount,
        },
        recent_activity: recentActivity,
      },
    });
  }),
);

export default router;
