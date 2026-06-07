import { v4 as uuidv4 } from "uuid";
import type {
  BulkNotification,
  BulkNotificationAudience,
  BulkNotificationChannel,
  BulkNotificationSendResult,
  BulkNotificationStatus,
} from "../../shared/bulk-notifications";
import db from "../db";
import { emitBroadcastProgress } from "../socket";
import { AppError } from "../utils/error-handler";
import { announcementEmail, sendEmail } from "../utils/email";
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

function selectRecipients(
  schoolId: string,
  audience: BulkNotificationAudience,
): BulkNotificationRecipientRow[] {
  if (audience === "all") {
    return db
      .prepare(
        `SELECT id, email, name, phone, role
         FROM users
         WHERE school_id = ?
           AND COALESCE(is_active, 1) = 1
           AND role IN ('admin', 'teacher', 'parent', 'student', 'staff')
         ORDER BY created_at ASC`,
      )
      .all(schoolId) as BulkNotificationRecipientRow[];
  }

  if (audience === "parents") {
    return db
      .prepare(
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
      )
      .all(schoolId) as BulkNotificationRecipientRow[];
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
  return db
    .prepare(
      `SELECT id, email, name, phone, role
       FROM users
       WHERE school_id = ?
         AND COALESCE(is_active, 1) = 1
         AND role = ?
       ORDER BY created_at ASC`,
    )
    .all(schoolId, role) as BulkNotificationRecipientRow[];
}

function getSchoolName(schoolId: string): string {
  const school = db
    .prepare("SELECT name FROM schools WHERE id = ?")
    .get(schoolId) as SchoolNameRow | undefined;
  return school?.name ?? "Your school";
}

function getBulkNotification(
  id: string,
  schoolId: string,
): BulkNotificationRow | undefined {
  return db
    .prepare(
      `SELECT ${BULK_NOTIFICATION_COLUMNS}
       FROM bulk_notifications
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as BulkNotificationRow | undefined;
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

function persistBulkNotificationDelivery(
  notification: BulkNotificationRow,
  recipients: BulkNotificationRecipientRow[],
  source: SendBulkNotificationInput["source"],
): BulkNotificationSendResult {
  const emailRecipientCount = channelUsesEmail(notification.channel)
    ? recipients.filter((recipient) => recipient.email.trim().length > 0).length
    : 0;
  const smsRecipientCount = channelUsesSms(notification.channel)
    ? recipients.filter((recipient) => recipient.phone?.trim()).length
    : 0;

  return db.transaction(() => {
    const claim =
      source === "scheduler"
        ? db
            .prepare(
              `UPDATE bulk_notifications
               SET status = 'sending', updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND school_id = ? AND status = 'draft'`,
            )
            .run(notification.id, notification.school_id)
        : db
            .prepare(
              `UPDATE bulk_notifications
               SET status = 'sending', updated_at = CURRENT_TIMESTAMP
               WHERE id = ? AND school_id = ? AND status IN ('draft', 'failed')`,
            )
            .run(notification.id, notification.school_id);

    if (claim.changes !== 1) {
      throw new AppError("Notification is no longer available to send.", 409);
    }

    const insertNotification = db.prepare(
      `INSERT INTO notifications (
         id,
         user_id,
         title,
         message,
         type,
         link,
         broadcast_id,
         school_id,
         individual_account_id
       ) VALUES (?, ?, ?, ?, 'info', NULL, ?, ?, NULL)`,
    );

    for (const recipient of recipients) {
      insertNotification.run(
        uuidv4(),
        recipient.id,
        notification.title,
        notification.message,
        notification.id,
        notification.school_id,
      );
    }

    db.prepare(
      `UPDATE bulk_notifications
       SET status = 'sent',
           recipient_count = ?,
           delivered_count = ?,
           failed_count = 0,
           sent_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      recipients.length,
      recipients.length,
      notification.id,
      notification.school_id,
    );

    return {
      id: notification.id,
      recipient_count: recipients.length,
      delivered_count: recipients.length,
      failed_count: 0,
      email_recipient_count: emailRecipientCount,
      sms_recipient_count: smsRecipientCount,
    };
  })();
}

function markScheduledNotificationFailed(
  notification: BulkNotificationRow,
  message: string,
): void {
  db.prepare(
    `UPDATE bulk_notifications
     SET status = 'failed',
         failed_count = 1,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND school_id = ? AND status = 'draft'`,
  ).run(notification.id, notification.school_id);
  logger.warn("Scheduled bulk notification failed", {
    bulk_notification_id: notification.id,
    school_id: notification.school_id,
    message,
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

      void sendEmail({
        to: recipient.email,
        subject: `[EduFlow] ${notification.title}`,
        html: announcementEmail(
          notification.title,
          notification.message,
          schoolName,
        ),
        text: `${notification.title}\n\n${notification.message}`,
      }).catch((error: Error) => {
        logger.warn("Bulk notification email delivery failed", {
          bulk_notification_id: notification.id,
          recipient_id: recipient.id,
          error: error.message,
        });
      });
    }
  }

  if (channelUsesSms(notification.channel)) {
    for (const recipient of recipients) {
      const phone = recipient.phone?.trim();
      if (!phone) {
        continue;
      }

      void sendSms(
        phone,
        `EduFlow Pro: ${notification.title}\n${notification.message}`,
      ).catch((error: Error) => {
        logger.warn("Bulk notification SMS delivery failed", {
          bulk_notification_id: notification.id,
          recipient_id: recipient.id,
          error: error.message,
        });
      });
    }
  }
}

export function sendBulkNotificationById(
  input: SendBulkNotificationInput,
): BulkNotificationSendResult {
  const notification = getBulkNotification(input.id, input.schoolId);
  if (!notification) {
    throw new AppError("Notification not found", 404);
  }

  ensureSendable(notification, input.source);

  const recipients = selectRecipients(
    input.schoolId,
    notification.target_audience,
  );
  if (recipients.length === 0) {
    throw new AppError("No active recipients found for this audience.", 409);
  }

  const result = persistBulkNotificationDelivery(
    notification,
    recipients,
    input.source,
  );
  fanOutExternalDeliveries(notification, recipients, getSchoolName(input.schoolId));
  emitBroadcastProgress(input.schoolId, {
    broadcast_id: notification.id,
    delivered_count: result.delivered_count,
    failed_count: result.failed_count,
    target_count: result.recipient_count,
  });

  return result;
}

export function processDueBulkNotifications(
  now: Date = new Date(),
  limit = 25,
): ProcessDueBulkNotificationsResult {
  const dueRows = db
    .prepare(
      `SELECT ${BULK_NOTIFICATION_COLUMNS}
       FROM bulk_notifications
       WHERE status = 'draft'
         AND scheduled_at IS NOT NULL
         AND trim(scheduled_at) != ''
         AND datetime(scheduled_at) <= datetime(?)
       ORDER BY datetime(scheduled_at) ASC, created_at ASC
       LIMIT ?`,
    )
    .all(now.toISOString(), limit) as BulkNotificationRow[];

  let sent = 0;
  let failed = 0;

  for (const notification of dueRows) {
    try {
      sendBulkNotificationById({
        id: notification.id,
        schoolId: notification.school_id,
        source: "scheduler",
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      const message =
        error instanceof Error ? error.message : "Scheduled send failed";
      markScheduledNotificationFailed(notification, message);
    }
  }

  return {
    processed: dueRows.length,
    sent,
    failed,
  };
}

export function startBulkNotificationScheduler(
  intervalMs = 60_000,
): BulkNotificationScheduler {
  let running = false;

  const tick = () => {
    if (running) {
      return;
    }

    running = true;
    try {
      const result = processDueBulkNotifications();
      if (result.processed > 0) {
        logger.info("Processed scheduled bulk notifications", result);
      }
    } catch (error) {
      logger.error("Scheduled bulk notification runner failed", {
        error: error instanceof Error ? error.message : "Unknown scheduler error",
      });
    } finally {
      running = false;
    }
  };

  const timer = setInterval(tick, intervalMs);
  timer.unref();
  tick();
  logger.info("Scheduled bulk notification runner started", { intervalMs });

  return {
    stop: () => {
      clearInterval(timer);
      logger.info("Scheduled bulk notification runner stopped");
    },
  };
}
