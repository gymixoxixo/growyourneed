import * as Sentry from "@sentry/node";
import { Worker } from "bullmq";
import { v4 as uuidv4 } from "uuid";
import { qAll, qRun } from "../db-query";
import redisClient, { redisAvailable } from "../redis";
import { _sendEmailNow } from "../utils/email";
import { getErrorMessage } from "../utils/error-details";
import logger from "../utils/logger";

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

interface SchoolExportData {
  students: StudentExportRow[];
  invoices: InvoiceExportRow[];
  admins: AdminEmailRow[];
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

async function loadExportSchools(): Promise<SchoolExportRow[]> {
  return qAll<SchoolExportRow>(
    "SELECT DISTINCT school_id FROM users WHERE role = 'admin' AND school_id IS NOT NULL",
  );
}

async function loadSchoolExportData(schoolId: string): Promise<SchoolExportData> {
  const [students, invoices, admins] = await Promise.all([
    qAll<StudentExportRow>(
      "SELECT id, name, email, grade, status, created_at FROM students WHERE school_id = ?",
      [schoolId],
    ),
    qAll<InvoiceExportRow>(
      "SELECT invoice_number, type, amount, status, due_date FROM invoices WHERE school_id = ?",
      [schoolId],
    ),
    qAll<AdminEmailRow>("SELECT email FROM users WHERE school_id = ? AND role = 'admin'", [
      schoolId,
    ]),
  ]);

  return { students, invoices, admins };
}

async function sendExportEmail(
  admin: AdminEmailRow,
  studentCsv: string,
  invoiceCsv: string,
): Promise<void> {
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
    logger.error(`[Worker] Failed to send export email to ${admin.email}`, {
      error: getErrorMessage(emailErr),
    });
  }
}

async function writeExportAuditLog(schoolId: string, adminCount: number): Promise<void> {
  if (adminCount === 0) {
    return;
  }

  try {
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        "system",
        "EXPORT",
        "CRON",
        `Weekly automated background export sent to ${adminCount} admins`,
        schoolId,
      ],
    );
  } catch (dbErr: unknown) {
    logger.warn("[Worker] Failed to write export audit log", {
      schoolId,
      error: getErrorMessage(dbErr),
    });
  }
}

async function processSchoolExport(schoolId: string): Promise<void> {
  const { students, invoices, admins } = await loadSchoolExportData(schoolId);
  const studentCsv = buildCsv(students);
  const invoiceCsv = buildCsv(invoices);

  for (const admin of admins) {
    await sendExportEmail(admin, studentCsv, invoiceCsv);
  }

  await writeExportAuditLog(schoolId, admins.length);
}

async function runWeeklyExport(jobId: string | number | undefined): Promise<void> {
  logger.info(`[Worker] Starting weekly export for all schools (Job ${jobId})`);

  const schools = await loadExportSchools();
  for (const { school_id } of schools) {
    await processSchoolExport(school_id);
  }
}

export const exportWorker = redisAvailable
  ? new Worker(
      "exportQueue",
      async (job) => {
        switch (job.name) {
          case "weekly-export": {
            await runWeeklyExport(job.id);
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
