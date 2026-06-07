import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest } from "../../middleware/auth";
import { getIndividualAccountById } from "../../utils/ownership";
import { AppError, catchAsync } from "../../utils/error-handler";
import type {
  IndividualActivityRow,
  IndividualAccountRow,
} from "../../types/individual";

interface CountRow {
  count: number;
}

interface MemberSinceRow {
  days: number | null;
}

const router = Router();

const getAccount = (accountId: string) =>
  getIndividualAccountById(accountId) as IndividualAccountRow | undefined;

router.get(
  "/overview",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const accountId = req.user.individual_account_id;
    if (!accountId) {
      throw new AppError("Individual account not found.", 404);
    }

    const account = getAccount(accountId);
    if (!account) {
      throw new AppError("Individual account not found.", 404);
    }

    const documentCount =
      (
        db
          .prepare(
            "SELECT COUNT(*) as count FROM documents WHERE individual_account_id = ?",
          )
          .get(accountId) as CountRow | undefined
      )?.count ?? 0;
    const openTicketCount =
      (
        db
          .prepare(
            "SELECT COUNT(*) as count FROM support_tickets WHERE individual_account_id = ? AND status IN ('open', 'in-progress')",
          )
          .get(accountId) as CountRow | undefined
      )?.count ?? 0;
    const unreadNotifications =
      (
        db
          .prepare(
            "SELECT COUNT(*) as count FROM notifications WHERE individual_account_id = ? AND (user_id = ? OR user_id IS NULL) AND read = 0",
          )
          .get(accountId, req.user.id) as CountRow | undefined
      )?.count ?? 0;
    const conversationCount =
      (
        db
          .prepare(
            "SELECT COUNT(*) as count FROM conversations WHERE individual_account_id = ? AND user_id = ?",
          )
          .get(accountId, req.user.id) as CountRow | undefined
      )?.count ?? 0;
    const trainingSourceCount =
      (
        db
          .prepare(
            "SELECT COUNT(*) as count FROM training_sources WHERE individual_account_id = ?",
          )
          .get(accountId) as CountRow | undefined
      )?.count ?? 0;
    const memberSince =
      (
        db
          .prepare(
            "SELECT CAST(julianday('now') - julianday(created_at) AS INTEGER) as days FROM users WHERE id = ?",
          )
          .get(req.user.id) as MemberSinceRow | undefined
      )?.days ?? 0;

    const recentActivity = db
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
         LIMIT 12`,
      )
      .all(accountId) as IndividualActivityRow[];

    res.json({
      status: "success",
      data: {
        account,
        member_since: {
          created_at: account.created_at,
          days: Math.max(memberSince, 0),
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
