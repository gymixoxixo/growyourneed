import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import {
  type AdminCsvImportResponse,
  type AdminImportTemporaryCredential,
  type AdminExportHistoryItem,
  type AdminExportType,
  type AdminImportType,
} from "../../shared/admin-exports";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import {
  assertPasswordMeetsPolicy,
  generatePolicyCompliantTemporaryPassword,
} from "../services/security-policy";
import type { GenericRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  adminCsvImportSchema,
  adminExportHistoryQuerySchema,
  adminExportTypeParamSchema,
} from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

interface ExportDefinition {
  entityType: string;
  filename: string;
  columns: readonly string[];
  sql: string;
}

interface CsvRow {
  [key: string]: string;
}

const exportDefinitions: Record<AdminExportType, ExportDefinition> = {
  students: {
    entityType: "STUDENTS",
    filename: "students-export.csv",
    columns: [
      "id",
      "name",
      "email",
      "grade",
      "status",
      "parent_name",
      "parent_email",
      "parent_phone",
      "date_of_birth",
      "address",
      "school_id",
      "created_at",
      "updated_at",
    ],
    sql: "SELECT id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id, created_at, updated_at FROM students WHERE school_id = ? ORDER BY created_at DESC",
  },
  users: {
    entityType: "USERS",
    filename: "users-export.csv",
    columns: ["id", "email", "role", "name", "phone", "created_at"],
    sql: "SELECT id, email, role, name, phone, created_at FROM users WHERE school_id = ? ORDER BY created_at DESC",
  },
  invoices: {
    entityType: "INVOICES",
    filename: "invoices-export.csv",
    columns: [
      "id",
      "invoice_number",
      "type",
      "student_id",
      "vendor_name",
      "amount",
      "status",
      "due_date",
      "description",
      "school_id",
      "created_at",
      "updated_at",
    ],
    sql: "SELECT id, invoice_number, type, student_id, vendor_name, amount, status, due_date, description, school_id, created_at, updated_at FROM invoices WHERE school_id = ? ORDER BY created_at DESC",
  },
  attendance: {
    entityType: "ATTENDANCE",
    filename: "attendance-export.csv",
    columns: [
      "id",
      "student_id",
      "date",
      "status",
      "notes",
      "school_id",
      "created_at",
      "updated_at",
    ],
    sql: "SELECT id, student_id, date, status, notes, school_id, created_at, updated_at FROM attendance WHERE school_id = ? ORDER BY date DESC, created_at DESC",
  },
  grades: {
    entityType: "GRADES",
    filename: "grades-export.csv",
    columns: [
      "id",
      "student_id",
      "course_id",
      "grade",
      "semester",
      "comments",
      "school_id",
      "created_at",
      "updated_at",
    ],
    sql: "SELECT id, student_id, course_id, grade, semester, comments, school_id, created_at, updated_at FROM grades WHERE school_id = ? ORDER BY created_at DESC",
  },
  courses: {
    entityType: "COURSES",
    filename: "courses-export.csv",
    columns: [
      "id",
      "name",
      "code",
      "teacher_id",
      "description",
      "credits",
      "status",
      "school_id",
      "created_at",
      "updated_at",
    ],
    sql: "SELECT id, name, code, teacher_id, description, credits, status, school_id, created_at, updated_at FROM courses WHERE school_id = ? ORDER BY created_at DESC",
  },
  payroll: {
    entityType: "PAYROLL",
    filename: "payroll-export.csv",
    columns: [
      "id",
      "user_id",
      "amount",
      "status",
      "pay_period",
      "pay_date",
      "deductions",
      "net_amount",
      "school_id",
      "created_at",
      "updated_at",
    ],
    sql: "SELECT id, user_id, amount, status, pay_period, pay_date, deductions, net_amount, school_id, created_at, updated_at FROM payroll WHERE school_id = ? ORDER BY created_at DESC",
  },
  all: {
    entityType: "ALL",
    filename: "activity-log-export.csv",
    columns: [
      "id",
      "user_id",
      "user_name",
      "action",
      "entity_type",
      "entity_id",
      "details",
      "school_id",
      "created_at",
    ],
    sql: "SELECT a.id, a.user_id, u.name as user_name, a.action, a.entity_type, a.entity_id, a.details, a.school_id, a.created_at FROM audit_logs a LEFT JOIN users u ON a.user_id = u.id WHERE a.school_id = ? ORDER BY a.created_at DESC",
  },
};

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }

  return req.user.school_id;
}

function escapeCsvCell(value: string | number | boolean | null): string {
  const text = value === null ? "" : String(value);
  return text.includes(",") || text.includes('"') || text.includes("\n")
    ? `"${text.replace(/"/g, '""')}"`
    : text;
}

function buildCsv(rows: GenericRow[], columns: readonly string[]): string {
  const csvRows = [columns.join(",")];

  for (const row of rows) {
    csvRows.push(
      columns.map((column) => escapeCsvCell(row[column] ?? null)).join(","),
    );
  }

  return csvRows.join("\n");
}

function parseCsv(csvText: string): CsvRow[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) {
    return [];
  }

  const headers = lines[0]
    .split(",")
    .map((header) => header.trim().replace(/^"|"$/g, ""));
  const rows: CsvRow[] = [];

  for (let index = 1; index < lines.length; index += 1) {
    const values = lines[index]
      .split(",")
      .map((value) => value.trim().replace(/^"|"$/g, ""));

    if (values.length !== headers.length) {
      continue;
    }

    const row: CsvRow = {};
    for (let columnIndex = 0; columnIndex < headers.length; columnIndex += 1) {
      row[headers[columnIndex]] = values[columnIndex];
    }
    rows.push(row);
  }

  return rows;
}

function getExportHistory(schoolId: string, limit?: number): AdminExportHistoryItem[] {
  const queryLimit = limit ? " LIMIT ?" : "";
  const params = limit ? [schoolId, limit] : [schoolId];

  return db
    .prepare(
      `SELECT id, user_id, action, entity_type, entity_id, details, school_id, created_at
       FROM audit_logs
       WHERE school_id = ? AND action = 'EXPORT'
       ORDER BY created_at DESC${queryLimit}`,
    )
    .all(...params) as AdminExportHistoryItem[];
}

router.get(
  "/history",
  validate(adminExportHistoryQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    res.json({ status: "success", data: getExportHistory(schoolId, 100) });
  }),
);

router.get(
  "/:type",
  validate(adminExportTypeParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const type = req.params.type as AdminExportType;
    const definition = exportDefinitions[type];
    const rows = db.prepare(definition.sql).all(schoolId) as GenericRow[];
    const csv = buildCsv(rows, definition.columns);

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "EXPORT",
      definition.entityType,
      `Exported ${rows.length} ${type} records`,
      schoolId,
    );

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${definition.filename}"`,
    );
    res.send(csv);
  }),
);

router.get(
  "/",
  validate(adminExportHistoryQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    res.json({ status: "success", data: getExportHistory(schoolId) });
  }),
);

router.post(
  "/import/:type",
  validate(adminCsvImportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const type = req.params.type as AdminImportType;
    const { csv } = req.body as { csv: string };
    const schoolId = requireSchoolId(req);
    const rows = parseCsv(csv);

    if (rows.length === 0) {
      throw new AppError("CSV contains no valid data rows", 400);
    }

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];
    const temporaryCredentials: AdminImportTemporaryCredential[] = [];

    if (type === "students") {
      const insertStmt = db.prepare(
        "INSERT INTO students (id, name, email, grade, status, parent_name, parent_email, parent_phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      );
      const checkStmt = db.prepare(
        "SELECT id FROM students WHERE email = ? AND school_id = ?",
      );

      for (const row of rows) {
        if (!row.name || !row.email) {
          errors.push(`Row skipped: missing name or email (${row.name || "?"})`);
          skipped += 1;
          continue;
        }

        const existing = checkStmt.get(row.email, schoolId);
        if (existing) {
          errors.push(`Skipped duplicate: ${row.email}`);
          skipped += 1;
          continue;
        }

        insertStmt.run(
          uuidv4(),
          row.name,
          row.email,
          row.grade || null,
          row.status || "active",
          row.parent_name || null,
          row.parent_email || null,
          row.parent_phone || null,
          schoolId,
        );
        imported += 1;
      }
    } else if (type === "users") {
      const bcrypt = await import("bcryptjs");
      const insertStmt = db.prepare(
        "INSERT INTO users (id, email, password, role, name, phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      );
      const checkStmt = db.prepare(
        "SELECT id FROM users WHERE email = ? AND school_id = ?",
      );
      const validRoles = ["admin", "teacher", "student", "parent", "staff"];

      for (const row of rows) {
        if (!row.email || !row.name) {
          errors.push(`Row skipped: missing name or email (${row.name || "?"})`);
          skipped += 1;
          continue;
        }

        const existing = checkStmt.get(row.email, schoolId);
        if (existing) {
          errors.push(`Skipped duplicate: ${row.email}`);
          skipped += 1;
          continue;
        }

        const role = validRoles.includes(row.role) ? row.role : "student";
        const suppliedPassword = row.password?.trim();
        const password =
          suppliedPassword || generatePolicyCompliantTemporaryPassword(schoolId);

        try {
          assertPasswordMeetsPolicy(password, schoolId);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : "Password policy failed";
          errors.push(`Row skipped: password rejected for ${row.email} (${message})`);
          skipped += 1;
          continue;
        }

        const passwordHash = bcrypt.hashSync(password, 10);
        insertStmt.run(
          uuidv4(),
          row.email,
          passwordHash,
          role,
          row.name,
          row.phone || null,
          schoolId,
        );
        if (!suppliedPassword) {
          temporaryCredentials.push({
            email: row.email,
            temporary_password: password,
          });
        }
        imported += 1;
      }
    }

    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "IMPORT",
      type.toUpperCase(),
      `Imported ${imported} ${type} records (${skipped} skipped)`,
      schoolId,
    );

    const response: AdminCsvImportResponse = {
      status: "success",
      data: {
        imported,
        skipped,
        errors: errors.slice(0, 20),
        temporary_credentials: temporaryCredentials,
      },
    };

    res.status(201).json(response);
  }),
);

export default router;
