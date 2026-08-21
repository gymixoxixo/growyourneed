import { v4 as uuidv4 } from "uuid";
import type {
  BulkNotification,
  BulkNotificationAudience,
  BulkNotificationChannel,
  BulkNotificationSendResult,
  BulkNotificationStatus,
} from "../../shared/bulk-notifications";
import { knex, qAll, qGet, qRun } from "../db-query";
import { emitBroadcastProgress } from "../socket";
import { announcementEmail, sendEmail } from "../utils/email";
import { AppError } from "../utils/error-handler";
import logger from "../utils/logger";
import { sendSms } from "../utils/sms";

export const BULK_NOTIFICATION_COLUMNS =
  "id, title, message, channel, target_audience, scheduled_at, sent_at, recipient_count, delivered_count, failed_count, status, created_by, school_id, created_at, updated_at";

export interface BulkNotificationRow extends BulkNotification {
  channel: BulkNotificationChannel;
  target_audience: BulkNotificationAudience;
  status: BulkNotificationStatus;
}

interface BulkNotificationRecipientRow {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: string;
}

interface SchoolNameRow {
  name: string;
}

interface NotificationInsertRow {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: "info";
  link: null;
  broadcast_id: string;
  school_id: string;
  individual_account_id: null;
}

interface SendBulkNotificationInput {
  id: string;
  schoolId: string;
  source: "manual" | "scheduler";
}

export interface ProcessDueBulkNotificationsResult {
  processed: number;
  sent: number;
  failed: number;
}

export interface BulkNotificationScheduler {
  stop: () => void;
}

function channelUsesEmail(channel: BulkNotificationChannel): boolean {
  return channel === "email" || channel === "both";
}

function channelUsesSms(channel: BulkNotificationChannel): boolean {
  return channel === "sms" || channel === "both";
}

async function selectRecipients(
  schoolId: string,
  audience: BulkNotificationAudience,
): Promise<BulkNotificationRecipientRow[]> {
  if (audience === "all") {
    return qAll<BulkNotificationRecipientRow>(
      `SELECT id, email, name, phone, role
       FROM users
       WHERE school_id = ?
         AND COALESCE(is_active, 1) = 1
         AND role IN ('admin', 'teacher', 'parent', 'student', 'staff')
       ORDER BY created_at ASC`,
      [schoolId],
    );
  }

  if (audience === "parents") {
    return qAll<BulkNotificationRecipientRow>(
      `SELECT DISTINCT u.id, u.email, u.name, u.phone, u.role
       FROM users u
       LEFT JOIN guardian_student_relationships gsr
         ON gsr.school_id = u.school_id
        AND gsr.status = 'active'
        AND (
          gsr.guardian_user_id = u.id
          OR lower(trim(gsr.guardian_email)) = lower(u.email)
        )
       WHERE u.school_id = ?
         AND COALESCE(u.is_active, 1) = 1
         AND (u.role = 'parent' OR gsr.id IS NOT NULL)
       ORDER BY u.created_at ASC`,
      [schoolId],
    );
  }

  const roleByAudience: Record<
    Exclude<BulkNotificationAudience, "all" | "parents">,
    "student" | "teacher" | "staff"
  > = {
    students: "student",
    teachers: "teacher",
    staff: "staff",
  };
  const role = roleByAudience[audience];
  return qAll<BulkNotificationRecipientRow>(
    `SELECT id, email, name, phone, role
     FROM users
     WHERE school_id = ?
       AND COALESCE(is_active, 1) = 1
       AND role = ?
     ORDER BY created_at ASC`,
    [schoolId, role],
  );
}

async function getSchoolName(schoolId: string): Promise<string> {
  const school = await qGet<SchoolNameRow>("SELECT name FROM schools WHERE id = ?", [schoolId]);
  return school?.name ?? "Your school";
}

async function getBulkNotification(
  id: string,
  schoolId: string,
): Promise<BulkNotificationRow | undefined> {
  return qGet<BulkNotificationRow>(
    `SELECT ${BULK_NOTIFICATION_COLUMNS}
     FROM bulk_notifications
     WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

function ensureSendable(
  notification: BulkNotificationRow,
  source: SendBulkNotificationInput["source"],
): void {
  if (notification.status === "sent") {
    throw new AppError("Notification has already been sent.", 409);
  }
  if (notification.status === "sending") {
    throw new AppError("Notification is already sending.", 409);
  }
  if (notification.status === "cancelled") {
    throw new AppError("Cancelled notifications cannot be sent.", 409);
  }
  if (source === "scheduler" && notification.status !== "draft") {
    throw new AppError("Only draft scheduled notifications can be sent.", 409);
  }
}

function buildNotificationRows(
  notification: BulkNotificationRow,
  recipients: BulkNotificationRecipientRow[],
): NotificationInsertRow[] {
  return recipients.map((recipient) => ({
    id: uuidv4(),
    user_id: recipient.id,
    title: notification.title,
    message: notification.message,
    type: "info",
    link: null,
    broadcast_id: notification.id,
    school_id: notification.school_id,
    individual_account_id: null,
  }));
}

async function persistBulkNotificationDelivery(
  notification: BulkNotificationRow,
  recipients: BulkNotificationRecipientRow[],
  source: SendBulkNotificationInput["source"],
): Promise<BulkNotificationSendResult> {
  const emailRecipientCount = channelUsesEmail(notification.channel)
    ? recipients.filter((recipient) => recipient.email.trim().length > 0).length
    : 0;
  const smsRecipientCount = channelUsesSms(notification.channel)
    ? recipients.filter((recipient) => recipient.phone?.trim()).length
    : 0;

  return knex.transaction(async (trx) => {
    const eligibleStatuses: BulkNotificationStatus[] =
      source === "scheduler" ? ["draft"] : ["draft", "failed"];
    const claimedCount = await trx("bulk_notifications")
      .where({ id: notification.id, school_id: notification.school_id })
      .whereIn("status", eligibleStatuses)
      .update({
        status: "sending",
        updated_at: knex.fn.now(),
      });

    if (claimedCount !== 1) {
      throw new AppError("Notification is no longer available to send.", 409);
    }

    await trx("notifications").insert(buildNotificationRows(notification, recipients));

    await trx("bulk_notifications")
      .where({ id: notification.id, school_id: notification.school_id })
      .update({
        status: "sent",
        recipient_count: recipients.length,
        delivered_count: recipients.length,
        failed_count: 0,
        sent_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });

    return {
      id: notification.id,
      recipient_count: recipients.length,
      delivered_count: recipients.length,
      failed_count: 0,
      email_recipient_count: emailRecipientCount,
      sms_recipient_count: smsRecipientCount,
    };
  });
}

async function markScheduledNotificationFailed(
  notification: BulkNotificationRow,
  message: string,
): Promise<void> {
  await qRun(
    `UPDATE bulk_notifications
     SET status = 'failed',
         failed_count = 1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND school_id = ? AND status = 'draft'`,
    [notification.id, notification.school_id],
  );
  logger.warn("Scheduled bulk notification failed", {
    bulk_notification_id: notification.id,
    school_id: notification.school_id,
    message,
  });
}

function formatUnknownError(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function trackExternalDelivery(
  promise: Promise<void>,
  notification: BulkNotificationRow,
  recipient: BulkNotificationRecipientRow,
  channel: "email" | "SMS",
): void {
  promise.catch((error: Error) => {
    logger.warn(`Bulk notification ${channel} delivery failed`, {
      bulk_notification_id: notification.id,
      recipient_id: recipient.id,
      error: error.message,
    });
  });
}

function fanOutExternalDeliveries(
  notification: BulkNotificationRow,
  recipients: BulkNotificationRecipientRow[],
  schoolName: string,
): void {
  if (channelUsesEmail(notification.channel)) {
    for (const recipient of recipients) {
      if (!recipient.email.trim()) {
        continue;
      }

      trackExternalDelivery(
        sendEmail({
          to: recipient.email,
          subject: `[EduFlow] ${notification.title}`,
          html: announcementEmail(notification.title, notification.message, schoolName),
          text: `${notification.title}\n\n${notification.message}`,
        }),
        notification,
        recipient,
        "email",
      );
    }
  }

  if (channelUsesSms(notification.channel)) {
    for (const recipient of recipients) {
      const phone = recipient.phone?.trim();
      if (!phone) {
        continue;
      }

      trackExternalDelivery(
        sendSms(phone, `EduFlow Pro: ${notification.title}\n${notification.message}`),
        notification,
        recipient,
        "SMS",
      );
    }
  }
}

export async function sendBulkNotificationById(
  input: SendBulkNotificationInput,
): Promise<BulkNotificationSendResult> {
  const notification = await getBulkNotification(input.id, input.schoolId);
  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  ensureSendable(notification, input.source);

  const recipients = await selectRecipients(input.schoolId, notification.target_audience);
  if (recipients.length === 0) {
    throw new AppError("No active recipients found for this audience.", 409);
  }

  const result = await persistBulkNotificationDelivery(notification, recipients, input.source);
  fanOutExternalDeliveries(notification, recipients, await getSchoolName(input.schoolId));
  emitBroadcastProgress(input.schoolId, {
    broadcast_id: notification.id,
    delivered_count: result.delivered_count,
    failed_count: result.failed_count,
    target_count: result.recipient_count,
  });

  return result;
}

function isDueScheduledNotification(notification: BulkNotificationRow, dueTimeMs: number): boolean {
  if (!notification.scheduled_at) {
    return false;
  }

  const scheduledTime = Date.parse(notification.scheduled_at);
  return !Number.isNaN(scheduledTime) && scheduledTime <= dueTimeMs;
}

async function selectDueBulkNotifications(
  now: Date,
  limit: number,
): Promise<BulkNotificationRow[]> {
  const scheduledDrafts = await qAll<BulkNotificationRow>(
    `SELECT ${BULK_NOTIFICATION_COLUMNS}
     FROM bulk_notifications
     WHERE status = 'draft'
       AND scheduled_at IS NOT NULL
       AND trim(scheduled_at) != ''
     ORDER BY scheduled_at ASC, created_at ASC`,
  );
  const dueTimeMs = now.getTime();
  return scheduledDrafts
    .filter((notification) => isDueScheduledNotification(notification, dueTimeMs))
    .slice(0, limit);
}

export async function processDueBulkNotifications(
  now: Date = new Date(),
  limit = 25,
): Promise<ProcessDueBulkNotificationsResult> {
  const dueRows = await selectDueBulkNotifications(now, limit);
  let sent = 0;
  let failed = 0;

  for (const notification of dueRows) {
    try {
      await sendBulkNotificationById({
        id: notification.id,
        schoolId: notification.school_id,
        source: "scheduler",
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      const message = formatUnknownError(error, "Scheduled send failed");
      await markScheduledNotificationFailed(notification, message);
    }
  }

  return {
    processed: dueRows.length,
    sent,
    failed,
  };
}

function runSchedulerTick(tick: () => Promise<void>): void {
  tick().catch((error: Error) => {
    logger.error("Scheduled bulk notification runner failed", {
      error: error.message,
    });
  });
}

export function startBulkNotificationScheduler(intervalMs = 60_000): BulkNotificationScheduler {
  let running = false;

  const tick = async (): Promise<void> => {
    if (running) {
      return;
    }

    running = true;
    try {
      const result = await processDueBulkNotifications();
      if (result.processed > 0) {
        logger.info("Processed scheduled bulk notifications", result);
      }
    } catch (error) {
      logger.error("Scheduled bulk notification runner failed", {
        error: formatUnknownError(error, "Unknown scheduler error"),
      });
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => {
    runSchedulerTick(tick);
  }, intervalMs);
  timer.unref();
  runSchedulerTick(tick);
  logger.info("Scheduled bulk notification runner started", { intervalMs });

  return {
    stop: () => {
      clearInterval(timer);
      logger.info("Scheduled bulk notification runner stopped");
    },
  };
}
