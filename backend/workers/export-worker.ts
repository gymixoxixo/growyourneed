import { Worker } from "bullmq";
import * as Sentry from "@sentry/node";
import redisClient, { redisAvailable } from "../redis";
import db from "../db";
import { _sendEmailNow } from "../utils/email";
import { getErrorMessage } from "../utils/error-details";
import logger from "../utils/logger";
import { v4 as uuidv4 } from "uuid";

type CsvValue = string | number | null;
type CsvRow = Record<string, CsvValue>;

interface SchoolExportRow {
  school_id: string;
}

interface StudentExportRow extends CsvRow {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  status: string;
  created_at: string;
}

interface InvoiceExportRow extends CsvRow {
  invoice_number: string;
  type: string;
  amount: number;
  status: string;
  due_date: string | null;
}

interface AdminEmailRow {
  email: string;
}

const buildCsv = <TRow extends CsvRow>(data: TRow[]) => {
  if (data.length === 0) return "No data\n";

  const headers = Object.keys(data[0]);
  const rows = [headers.join(",")];
  for (const row of data) {
    rows.push(
      headers
        .map((header) => {
          const value = String(row[header] ?? "");
          return value.includes(",") || value.includes('"')
            ? `"${value.replace(/"/g, '""')}"`
            : value;
        })
        .join(","),
    );
  }
  return rows.join("\n");
};

export const exportWorker = redisAvailable
  ? new Worker(
      "exportQueue",
      async (job) => {
        switch (job.name) {
          case "weekly-export": {
            logger.info(
              `[Worker] Starting weekly export for all schools (Job ${job.id})`,
            );

            // 1. Get all distinct schools that have an admin user
            const schools = db
              .prepare(
                "SELECT DISTINCT school_id FROM users WHERE role = 'admin' AND school_id IS NOT NULL",
              )
              .all() as SchoolExportRow[];

            for (const { school_id } of schools) {
              // 2. Generate CSVs for this tenant only
              const students = db
                .prepare(
                  "SELECT id, name, email, grade, status, created_at FROM students WHERE school_id = ?",
                )
                .all(school_id) as StudentExportRow[];
              const invoices = db
                .prepare(
                  "SELECT invoice_number, type, amount, status, due_date FROM invoices WHERE school_id = ?",
                )
                .all(school_id) as InvoiceExportRow[];

              const studentCsv = buildCsv(students);
              const invoiceCsv = buildCsv(invoices);

              // 3. Find admins for this school to email
              const admins = db
                .prepare(
                  "SELECT email FROM users WHERE school_id = ? AND role = 'admin'",
                )
                .all(school_id) as AdminEmailRow[];

              for (const admin of admins) {
                // 4. Send email with attachments via existing unqueued transport
                try {
                  await _sendEmailNow({
                    to: admin.email,
                    subject: "Weekly Automated Data Export - EduFlow Pro",
                    text: "Attached is your automated weekly data export from EduFlow Pro.",
                    html: "<p>Attached is your automated weekly data export consisting of the latest Students and Invoices.</p>",
                    attachments: [
                      { filename: "students-export.csv", content: studentCsv },
                      { filename: "invoices-export.csv", content: invoiceCsv },
                    ],
                  });
                } catch (emailErr: unknown) {
                  logger.error(
                    `[Worker] Failed to send export email to ${admin.email}`,
                    { error: getErrorMessage(emailErr) },
                  );
                }
              }

              // Log to audit log
              if (admins.length > 0) {
                try {
                  db.prepare(
                    "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
                  ).run(
                    uuidv4(),
                    "system",
                    "EXPORT",
                    "CRON",
                    `Weekly automated background export sent to ${admins.length} admins`,
                    school_id,
                  );
                } catch (dbErr: unknown) {
                  logger.warn("[Worker] Failed to write export audit log", {
                    schoolId: school_id,
                    error: getErrorMessage(dbErr),
                  });
                }
              }
            }
            break;
          }
          default:
            logger.warn(`[Worker] Unknown export job: ${job.name}`);
        }
      },
      {
        connection: redisClient,
        concurrency: 1, // Process serially to prevent DB memory heap spikes
      },
    )
  : null;

if (exportWorker) {
  exportWorker.on("failed", (job, err) => {
    logger.error(`[Worker] Export Job ${job?.id} failed: ${err.message}`, { err });
    Sentry.captureException(err, {
      tags: { jobName: job?.name, queue: "exportQueue" },
    });
  });
  exportWorker.on("completed", (job) => {
    logger.info(`[Worker] Export Job ${job?.id} completed successfully.`);
  });
  logger.info("[Worker] Background export cron worker initialized (Redis active).");
} else {
  logger.warn("[Worker] Redis unavailable — automated exports disabled.");
}
