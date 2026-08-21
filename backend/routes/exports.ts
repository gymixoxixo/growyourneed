import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminCsvImportResponse,
  AdminExportHistoryItem,
  AdminExportType,
  AdminImportTemporaryCredential,
  AdminImportType,
} from "../../shared/admin-exports";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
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

interface IdRow {
  id: string;
}

interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
  temporaryCredentials: AdminImportTemporaryCredential[];
}

const validImportRoles = ["admin", "teacher", "student", "parent", "staff"] as const;
type ImportUserRole = (typeof validImportRoles)[number];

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
    csvRows.push(columns.map((column) => escapeCsvCell(row[column] ?? null)).join(","));
  }

  return csvRows.join("\n");
}

function parseCsv(csvText: string): CsvRow[] {
  const lines = csvText.trim().split(/\r?\n/);
  if (lines.length < 2) {
    return [];
  }

  const headers = lines[0].split(",").map((header) => header.trim().replace(/^"|"$/g, ""));
  const rows: CsvRow[] = [];

  for (let index = 1; index < lines.length; index += 1) {
    const values = lines[index].split(",").map((value) => value.trim().replace(/^"|"$/g, ""));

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

function normalizeImportRole(value: string | undefined): ImportUserRole {
  for (const role of validImportRoles) {
    if (role === value) {
      return role;
    }
  }
  return "student";
}

async function getPasswordPolicyError(password: string, schoolId: string): Promise<string | null> {
  try {
    await assertPasswordMeetsPolicy(password, schoolId);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Password policy failed";
  }
}

async function getExportHistory(
  schoolId: string,
  limit?: number,
): Promise<AdminExportHistoryItem[]> {
  const queryLimit = limit ? " LIMIT ?" : "";
  const params = limit ? [schoolId, limit] : [schoolId];

  return qAll<AdminExportHistoryItem>(
    `SELECT id, user_id, action, entity_type, entity_id, details, school_id, created_at
       FROM audit_logs
       WHERE school_id = ? AND action = 'EXPORT'
       ORDER BY created_at DESC${queryLimit}`,
    params,
  );
}

async function importStudentRows(rows: CsvRow[], schoolId: string): Promise<ImportResult> {
  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of rows) {
    if (!(row.name && row.email)) {
      errors.push(`Row skipped: missing name or email (${row.name || "?"})`);
      skipped += 1;
      continue;
    }

    const existing = await qGet<IdRow>(
      "SELECT id FROM students WHERE email = ? AND school_id = ?",
      [row.email, schoolId],
    );
    if (existing) {
      errors.push(`Skipped duplicate: ${row.email}`);
      skipped += 1;
      continue;
    }

    await qRun(
      "INSERT INTO students (id, name, email, grade, status, parent_name, parent_email, parent_phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        row.name,
        row.email,
        row.grade || null,
        row.status || "active",
        row.parent_name || null,
        row.parent_email || null,
        row.parent_phone || null,
        schoolId,
      ],
    );
    imported += 1;
  }

  return { imported, skipped, errors, temporaryCredentials: [] };
}

async function importUserRows(rows: CsvRow[], schoolId: string): Promise<ImportResult> {
  const bcrypt = await import("bcryptjs");
  let imported = 0;
  let skipped = 0;
  const errors: string[] = [];
  const temporaryCredentials: AdminImportTemporaryCredential[] = [];

  for (const row of rows) {
    if (!(row.email && row.name)) {
      errors.push(`Row skipped: missing name or email (${row.name || "?"})`);
      skipped += 1;
      continue;
    }

    const existing = await qGet<IdRow>("SELECT id FROM users WHERE email = ? AND school_id = ?", [
      row.email,
      schoolId,
    ]);
    if (existing) {
      errors.push(`Skipped duplicate: ${row.email}`);
      skipped += 1;
      continue;
    }

    const role = normalizeImportRole(row.role);
    const suppliedPassword = row.password?.trim();
    const password = suppliedPassword || (await generatePolicyCompliantTemporaryPassword(schoolId));

    const passwordPolicyError = await getPasswordPolicyError(password, schoolId);
    if (passwordPolicyError) {
      errors.push(`Row skipped: password rejected for ${row.email} (${passwordPolicyError})`);
      skipped += 1;
      continue;
    }

    await qRun(
      "INSERT INTO users (id, email, password, role, name, phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        row.email,
        bcrypt.hashSync(password, 10),
        role,
        row.name,
        row.phone || null,
        schoolId,
      ],
    );
    if (!suppliedPassword) {
      temporaryCredentials.push({ email: row.email, temporary_password: password });
    }
    imported += 1;
  }

  return { imported, skipped, errors, temporaryCredentials };
}

async function importRowsByType(
  type: AdminImportType,
  rows: CsvRow[],
  schoolId: string,
): Promise<ImportResult> {
  return type === "students" ? importStudentRows(rows, schoolId) : importUserRows(rows, schoolId);
}

async function logImport(
  userId: string,
  schoolId: string,
  type: AdminImportType,
  result: ImportResult,
) {
  await qRun(
    "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    [
      uuidv4(),
      userId,
      "IMPORT",
      type.toUpperCase(),
      `Imported ${result.imported} ${type} records (${result.skipped} skipped)`,
      schoolId,
    ],
  );
}

function toImportResponse(result: ImportResult): AdminCsvImportResponse {
  return {
    status: "success",
    data: {
      imported: result.imported,
      skipped: result.skipped,
      errors: result.errors.slice(0, 20),
      temporary_credentials: result.temporaryCredentials,
    },
  };
}

router.get(
  "/history",
  validate(adminExportHistoryQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    res.json({ status: "success", data: await getExportHistory(schoolId, 100) });
  }),
);

router.get(
  "/:type",
  validate(adminExportTypeParamSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const type = req.params.type as AdminExportType;
    const definition = exportDefinitions[type];
    const rows = await qAll<GenericRow>(definition.sql, [schoolId]);
    const csv = buildCsv(rows, definition.columns);

    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "EXPORT",
        definition.entityType,
        `Exported ${rows.length} ${type} records`,
        schoolId,
      ],
    );

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${definition.filename}"`);
    res.send(csv);
  }),
);

router.get(
  "/",
  validate(adminExportHistoryQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    res.json({ status: "success", data: await getExportHistory(schoolId) });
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

    const result = await importRowsByType(type, rows, schoolId);
    await logImport(req.user.id, schoolId, type, result);
    res.status(201).json(toImportResponse(result));
  }),
);

export default router;
