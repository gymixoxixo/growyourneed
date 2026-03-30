import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import type { GenericRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// List export history - must be before /:type to avoid matching 'history' as a type
router.get(
  "/history",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        "SELECT id, user_id, action, entity_type, entity_id, details, school_id, created_at FROM audit_logs WHERE school_id = ? AND action = 'EXPORT' ORDER BY created_at DESC LIMIT 100",
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// Export data as CSV
router.get(
  "/:type",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { type } = req.params;
    const sid = req.user.school_id;
    let data: GenericRow[] = [];

    switch (type) {
      case "students":
        data = db
          .prepare(
            "SELECT id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id, created_at, updated_at FROM students WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      case "courses":
        data = db
          .prepare(
            "SELECT id, name, code, teacher_id, description, credits, status, school_id, created_at, updated_at FROM courses WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      case "invoices":
        data = db
          .prepare(
            "SELECT id, invoice_number, type, student_id, vendor_name, amount, status, due_date, description, school_id, created_at, updated_at FROM invoices WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      case "attendance":
        data = db
          .prepare(
            "SELECT id, student_id, date, status, notes, school_id, created_at, updated_at FROM attendance WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      case "grades":
        data = db
          .prepare(
            "SELECT id, student_id, course_id, grade, semester, comments, school_id, created_at, updated_at FROM grades WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      case "users":
        data = db
          .prepare(
            "SELECT id, email, role, name, phone, created_at FROM users WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      case "payroll":
        data = db
          .prepare(
            "SELECT id, user_id, amount, status, pay_period, pay_date, deductions, net_amount, school_id, created_at, updated_at FROM payroll WHERE school_id = ?",
          )
          .all(sid) as GenericRow[];
        break;
      default:
        return next(new AppError(`Unknown export type: ${type}`, 400));
    }

    if (data.length === 0)
      return res.json({
        status: "success",
        data: "",
        message: "No data to export",
      });

    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(",")];
    for (const row of data) {
      csvRows.push(
        headers
          .map((h) => {
            const val = String(row[h] ?? "");
            return val.includes(",") || val.includes('"')
              ? `"${val.replace(/"/g, '""')}"`
              : val;
          })
          .join(","),
      );
    }
    const csv = csvRows.join("\n");

    // Log the export
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "EXPORT",
      type.toUpperCase(),
      `Exported ${data.length} ${type} records`,
      sid,
    );

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${type}-export.csv`,
    );
    res.send(csv);
  }),
);

// List export history
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare(
        "SELECT id, user_id, action, entity_type, entity_id, details, school_id, created_at FROM audit_logs WHERE school_id = ? AND action = 'EXPORT' ORDER BY created_at DESC",
      )
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

// ── Bulk Import (CSV) ──────────────────────────────

interface CsvRow {
  [key: string]: string;
}

function parseCsv(csvText: string): CsvRow[] {
  const lines = csvText.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0]
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, ""));
  const rows: CsvRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i]
      .split(",")
      .map((v) => v.trim().replace(/^"|"$/g, ""));
    if (values.length !== headers.length) continue;
    const row: CsvRow = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j];
    }
    rows.push(row);
  }
  return rows;
}

const ALLOWED_IMPORT_TYPES = ["students", "users"] as const;
type ImportType = (typeof ALLOWED_IMPORT_TYPES)[number];

router.post(
  "/import/:type",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { type } = req.params;
    if (!ALLOWED_IMPORT_TYPES.includes(type as ImportType)) {
      return next(
        new AppError(
          `Import not supported for type: ${type}. Allowed: ${ALLOWED_IMPORT_TYPES.join(", ")}`,
          400,
        ),
      );
    }
    const { csv } = req.body as { csv: string };
    if (!csv || typeof csv !== "string") {
      return next(
        new AppError("Request body must include a 'csv' string field", 400),
      );
    }
    const rows = parseCsv(csv);
    if (rows.length === 0) {
      return next(new AppError("CSV contains no valid data rows", 400));
    }

    const sid = req.user.school_id;
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    if (type === "students") {
      const insertStmt = db.prepare(
        "INSERT INTO students (id, name, email, grade, status, parent_name, parent_email, parent_phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      );
      const checkStmt = db.prepare(
        "SELECT id FROM students WHERE email = ? AND school_id = ?",
      );

      for (const row of rows) {
        if (!row.name || !row.email) {
          errors.push(
            `Row skipped: missing name or email (${row.name || "?"})`,
          );
          skipped++;
          continue;
        }
        const existing = checkStmt.get(row.email, sid);
        if (existing) {
          errors.push(`Skipped duplicate: ${row.email}`);
          skipped++;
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
          sid,
        );
        imported++;
      }
    } else if (type === "users") {
      const bcrypt = await import("bcryptjs");
      const insertStmt = db.prepare(
        "INSERT INTO users (id, email, password, role, name, phone, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      );
      const checkStmt = db.prepare(
        "SELECT id FROM users WHERE email = ? AND school_id = ?",
      );

      for (const row of rows) {
        if (!row.email || !row.name) {
          errors.push(
            `Row skipped: missing name or email (${row.name || "?"})`,
          );
          skipped++;
          continue;
        }
        const existing = checkStmt.get(row.email, sid);
        if (existing) {
          errors.push(`Skipped duplicate: ${row.email}`);
          skipped++;
          continue;
        }
        const validRoles = ["admin", "teacher", "student", "parent", "staff"];
        const role = validRoles.includes(row.role) ? row.role : "student";
        const defaultPassword = bcrypt.hashSync("changeme123", 10);
        insertStmt.run(
          uuidv4(),
          row.email,
          defaultPassword,
          role,
          row.name,
          row.phone || null,
          sid,
        );
        imported++;
      }
    }

    // Log the import
    db.prepare(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, details, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      uuidv4(),
      req.user.id,
      "IMPORT",
      type.toUpperCase(),
      `Imported ${imported} ${type} records (${skipped} skipped)`,
      sid,
    );

    res.status(201).json({
      status: "success",
      data: { imported, skipped, errors: errors.slice(0, 20) },
    });
  }),
);

export default router;
