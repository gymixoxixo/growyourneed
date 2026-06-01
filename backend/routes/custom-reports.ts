import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { customReportSchema, runReportSchema } from "../validations";

const router = Router();
router.use(protect);

// ── Dataset registry (whitelist against SQL injection) ──────────────────────

interface ColumnDef {
  sql: string;
  label: string;
}

interface DatasetDef {
  table: string;
  columns: Record<string, ColumnDef>;
  filterColumns: Set<string>;
  groupByColumns: Set<string>;
}

const DATASETS = {
  students: {
    table: "students",
    columns: {
      id: { sql: "s.id", label: "ID" },
      name: { sql: "s.name", label: "Name" },
      email: { sql: "s.email", label: "Email" },
      grade: { sql: "s.grade", label: "Grade" },
      status: { sql: "s.status", label: "Status" },
      date_of_birth: { sql: "s.date_of_birth", label: "Date of Birth" },
      enrollment_date: { sql: "s.enrollment_date", label: "Enrollment Date" },
      created_at: { sql: "date(s.created_at)", label: "Created At" },
    },
    filterColumns: new Set(["grade", "status"]),
    groupByColumns: new Set(["grade", "status", "created_at"]),
  },
  attendance: {
    table: "attendance",
    columns: {
      id: { sql: "a.id", label: "ID" },
      student_id: { sql: "a.student_id", label: "Student ID" },
      date: { sql: "a.date", label: "Date" },
      status: { sql: "a.status", label: "Status" },
      subject: { sql: "a.subject", label: "Subject" },
      created_at: { sql: "date(a.created_at)", label: "Created At" },
    },
    filterColumns: new Set(["status", "subject", "date"]),
    groupByColumns: new Set(["status", "subject", "date"]),
  },
  invoices: {
    table: "invoices",
    columns: {
      id: { sql: "i.id", label: "ID" },
      student_id: { sql: "i.student_id", label: "Student ID" },
      amount: { sql: "i.amount", label: "Amount" },
      status: { sql: "i.status", label: "Status" },
      due_date: { sql: "i.due_date", label: "Due Date" },
      description: { sql: "i.description", label: "Description" },
      created_at: { sql: "date(i.created_at)", label: "Created At" },
    },
    filterColumns: new Set(["status", "due_date"]),
    groupByColumns: new Set(["status", "due_date", "created_at"]),
  },
  grades: {
    table: "grades",
    columns: {
      id: { sql: "g.id", label: "ID" },
      student_id: { sql: "g.student_id", label: "Student ID" },
      subject: { sql: "g.subject", label: "Subject" },
      score: { sql: "g.score", label: "Score" },
      grade: { sql: "g.grade", label: "Grade Letter" },
      created_at: { sql: "date(g.created_at)", label: "Created At" },
    },
    filterColumns: new Set(["subject", "grade"]),
    groupByColumns: new Set(["subject", "grade"]),
  },
  users: {
    table: "users",
    columns: {
      id: { sql: "u.id", label: "ID" },
      name: { sql: "u.name", label: "Name" },
      email: { sql: "u.email", label: "Email" },
      role: { sql: "u.role", label: "Role" },
      created_at: { sql: "date(u.created_at)", label: "Created At" },
    },
    filterColumns: new Set(["role"]),
    groupByColumns: new Set(["role", "created_at"]),
  },
  enrollments: {
    table: "enrollments",
    columns: {
      id: { sql: "e.id", label: "ID" },
      student_id: { sql: "e.student_id", label: "Student ID" },
      course_id: { sql: "e.course_id", label: "Course ID" },
      status: { sql: "e.status", label: "Status" },
      created_at: { sql: "date(e.created_at)", label: "Created At" },
    },
    filterColumns: new Set(["status", "course_id"]),
    groupByColumns: new Set(["status", "course_id", "created_at"]),
  },
} satisfies Record<string, DatasetDef>;

type DatasetKey = keyof typeof DATASETS;

const TABLE_ALIAS: Record<DatasetKey, string> = {
  students: "s",
  attendance: "a",
  invoices: "i",
  grades: "g",
  users: "u",
  enrollments: "e",
};

const REPORT_ORDER_DIRECTIONS = {
  asc: "ASC",
  desc: "DESC",
} as const;

interface ReportConfig {
  dataset: string;
  columns: string[];
  filters?: Record<string, string | number>;
  group_by?: string;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  limit?: number;
}

interface CustomReportRow {
  id: string;
  name: string;
  description: string | null;
  query_type: string;
  config_json: string;
  author: string | null;
  school_id: string;
  last_run_at: string | null;
  result_cache_json: string | null;
  created_at: string;
  updated_at: string;
}

const COLS =
  "id, name, description, query_type, config_json, author, school_id, last_run_at, created_at, updated_at";

function isDatasetKey(value: string): value is DatasetKey {
  return Object.prototype.hasOwnProperty.call(DATASETS, value);
}

function resolveDataset(value: string): {
  key: DatasetKey;
  definition: DatasetDef;
  alias: string;
} {
  if (!isDatasetKey(value)) {
    throw new AppError(`Unknown dataset: ${value}`, 400);
  }

  return {
    key: value,
    definition: DATASETS[value],
    alias: TABLE_ALIAS[value],
  };
}

function resolveDatasetColumn(
  dataset: DatasetDef,
  key: string,
  label: string,
): ColumnDef {
  const column = dataset.columns[key];
  if (!column) {
    throw new AppError(`${label} '${key}' not allowed`, 400);
  }
  return column;
}

// ── Safe SQL builder (type-safe whitelist, no injection possible) ───────────
function buildReportQuery(
  config: ReportConfig,
  schoolId: string,
): { sql: string; params: (string | number)[] } {
  const { definition: dataset, alias } = resolveDataset(config.dataset);
  const selectParts: string[] = [];

  for (const col of config.columns) {
    const def = resolveDatasetColumn(dataset, col, "Column");
    selectParts.push(`${def.sql} AS "${col}"`);
  }

  const params: (string | number)[] = [schoolId];
  const whereParts: string[] = [`${alias}.school_id = ?`];

  if (config.filters) {
    for (const [key, val] of Object.entries(config.filters)) {
      if (!dataset.filterColumns.has(key))
        throw new AppError(
          `Filter key '${key}' not allowed on dataset '${config.dataset}'`,
          400,
        );
      const colDef = resolveDatasetColumn(dataset, key, "Filter key");
      whereParts.push(`${colDef.sql} = ?`);
      params.push(val);
    }
  }

  let sql = `SELECT ${selectParts.join(", ")} FROM ${dataset.table} ${alias} WHERE ${whereParts.join(" AND ")}`;

  if (config.group_by) {
    if (!dataset.groupByColumns.has(config.group_by))
      throw new AppError(
        `group_by '${config.group_by}' not allowed on dataset '${config.dataset}'`,
        400,
      );
    const gbDef = resolveDatasetColumn(dataset, config.group_by, "group_by");
    sql += ` GROUP BY ${gbDef.sql}`;
  }

  if (config.sort_by) {
    const sbDef = resolveDatasetColumn(dataset, config.sort_by, "sort_by");
    const dir = REPORT_ORDER_DIRECTIONS[config.sort_dir ?? "asc"];
    sql += ` ORDER BY ${sbDef.sql} ${dir}`;
  }

  params.push(Math.min(config.limit ?? 100, 1000));
  sql += ` LIMIT ?`;

  return { sql, params };
}

// ── GET / ────────────────────────────────────────────────────────────────────
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT ${COLS} FROM custom_reports WHERE school_id = ? ORDER BY created_at DESC`,
      )
      .all(req.user.school_id) as CustomReportRow[];
    const data = rows.map((r) => ({
      ...r,
      config_json: (() => {
        try {
          return JSON.parse(r.config_json ?? "{}") as ReportConfig;
        } catch {
          return {} as ReportConfig;
        }
      })(),
    }));
    res.json({ status: "success", data });
  }),
);

// ── POST / ───────────────────────────────────────────────────────────────────
router.post(
  "/",
  restrictTo("admin"),
  validate(customReportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, description, query_type, config_json } = req.body as {
      name: string;
      description?: string;
      query_type: "tabular" | "chart" | "kpi" | "crosstab";
      config_json: ReportConfig;
    };
    const id = uuidv4();
    const author = req.user.name || req.user.email;
    db.prepare(
      `INSERT INTO custom_reports (id, name, description, query_type, config_json, author, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      name,
      description ?? null,
      query_type ?? "tabular",
      JSON.stringify(config_json),
      author,
      req.user.school_id,
    );
    const row = db
      .prepare(
        `SELECT ${COLS} FROM custom_reports WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id) as CustomReportRow;
    res.status(201).json({ status: "success", data: { ...row, config_json } });
  }),
);

// ── GET /:id ─────────────────────────────────────────────────────────────────
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS} FROM custom_reports WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CustomReportRow | undefined;
    if (!row) throw new AppError("Report not found", 404);
    const parsed = (() => {
      try {
        return JSON.parse(row.config_json ?? "{}") as ReportConfig;
      } catch {
        return {} as ReportConfig;
      }
    })();
    res.json({ status: "success", data: { ...row, config_json: parsed } });
  }),
);

// ── PUT /:id ─────────────────────────────────────────────────────────────────
router.put(
  "/:id",
  restrictTo("admin"),
  validate(customReportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, description, query_type, config_json } = req.body as {
      name: string;
      description?: string;
      query_type: "tabular" | "chart" | "kpi" | "crosstab";
      config_json: ReportConfig;
    };
    const result = db
      .prepare(
        `UPDATE custom_reports
         SET name = ?, description = ?, query_type = ?, config_json = ?,
             result_cache_json = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      )
      .run(
        name,
        description ?? null,
        query_type ?? "tabular",
        JSON.stringify(config_json),
        req.params.id,
        req.user.school_id,
      );
    if (result.changes === 0) throw new AppError("Report not found", 404);
    const row = db
      .prepare(
        `SELECT ${COLS} FROM custom_reports WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CustomReportRow;
    res.json({ status: "success", data: { ...row, config_json } });
  }),
);

// ── DELETE /:id ───────────────────────────────────────────────────────────────
router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const result = db
      .prepare("DELETE FROM custom_reports WHERE id = ? AND school_id = ?")
      .run(req.params.id, req.user.school_id);
    if (result.changes === 0) throw new AppError("Report not found", 404);
    res.json({ status: "success", data: null });
  }),
);

// ── POST /:id/run ─────────────────────────────────────────────────────────────
router.post(
  "/:id/run",
  validate(runReportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS}, result_cache_json FROM custom_reports WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as
      | (CustomReportRow & { result_cache_json: string | null })
      | undefined;
    if (!row) throw new AppError("Report not found", 404);

    const useCache = req.query.use_cache === "true";
    if (useCache && row.result_cache_json && row.last_run_at) {
      try {
        const cached = JSON.parse(row.result_cache_json) as Record<
          string,
          unknown
        >[];
        return res.json({
          status: "success",
          data: {
            rows: cached,
            row_count: cached.length,
            from_cache: true,
            last_run_at: row.last_run_at,
          },
        });
      } catch {
        /* corrupt cache — fall through */
      }
    }

    let config: ReportConfig;
    try {
      config = JSON.parse(row.config_json ?? "{}") as ReportConfig;
    } catch {
      throw new AppError(
        "Report config is corrupt — please re-save the report",
        422,
      );
    }

    if (req.query.limit) {
      config.limit = Math.min(Number(req.query.limit), 1000);
    }

    const { sql, params } = buildReportQuery(config, req.user.school_id);
    const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];

    db.prepare(
      `UPDATE custom_reports SET last_run_at = CURRENT_TIMESTAMP, result_cache_json = ? WHERE id = ?`,
    ).run(JSON.stringify(rows), row.id);

    return res.json({
      status: "success",
      data: {
        rows,
        row_count: rows.length,
        from_cache: false,
        last_run_at: new Date().toISOString(),
      },
    });
  }),
);

// ── GET /:id/export ───────────────────────────────────────────────────────────
router.get(
  "/:id/export",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const row = db
      .prepare(
        `SELECT ${COLS} FROM custom_reports WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CustomReportRow | undefined;
    if (!row) throw new AppError("Report not found", 404);

    let config: ReportConfig;
    try {
      config = JSON.parse(row.config_json ?? "{}") as ReportConfig;
    } catch {
      throw new AppError("Report config is corrupt", 422);
    }

    const { sql, params } = buildReportQuery(config, req.user.school_id);
    const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];

    const headers = rows.length > 0 ? Object.keys(rows[0]) : config.columns;
    const csvCell = (val: unknown): string => {
      if (val === null || val === undefined) return "";
      const str = String(val);
      return str.includes(",") || str.includes('"') || str.includes("\n")
        ? `"${str.replace(/"/g, '""')}"`
        : str;
    };
    const lines = [
      headers.join(","),
      ...rows.map((r) => headers.map((h) => csvCell(r[h])).join(",")),
    ];

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(row.name)}.csv"`,
    );
    return res.send(lines.join("\n"));
  }),
);

export default router;
