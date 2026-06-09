import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminCustomReport,
  AdminCustomReportColumnDefinition,
  AdminCustomReportConfig,
  AdminCustomReportQueryType,
} from "../../shared/admin-custom-reports";
import {
  adminCustomReportDatasets,
  adminCustomReportDefaultLimit,
  adminCustomReportMaxLimit,
  adminCustomReportQueryTypes,
} from "../../shared/admin-custom-reports";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  customReportConfigSchema,
  customReportExportSchema,
  customReportIdSchema,
  customReportListSchema,
  customReportSchema,
  customReportUpdateSchema,
  runReportSchema,
} from "../validations";

const router = Router();

router.use(protect);
router.use(restrictTo("admin"));

const REPORT_ORDER_DIRECTIONS = {
  asc: "ASC",
  desc: "DESC",
} as const;

const REPORT_COLUMNS =
  "id, name, description, query_type, config_json, author, school_id, last_run_at, created_at, updated_at";

interface CustomReportRow {
  id: string;
  name: string;
  description: string | null;
  query_type: string | null;
  config_json: string;
  author: string | null;
  school_id: string;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

interface CustomReportRunRow extends CustomReportRow {
  result_cache_json: string | null;
}

type ReportQueryValue = string | number;
type ReportRow = Record<string, unknown>;
type CustomReportDatasetDefinition =
  (typeof adminCustomReportDatasets)[keyof typeof adminCustomReportDatasets];
const readableEmptyReportConfig: AdminCustomReportConfig = {
  dataset: "students",
  columns: [],
  limit: adminCustomReportDefaultLimit,
};

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReportQueryType(value: string | null): value is AdminCustomReportQueryType {
  return value !== null && (adminCustomReportQueryTypes as readonly string[]).includes(value);
}

function normalizeReportQueryType(value: string | null): AdminCustomReportQueryType {
  if (value === null || value.trim() === "") {
    return "tabular";
  }
  if (!isReportQueryType(value)) {
    throw new AppError("Report type is invalid - please re-save the report", 422);
  }
  return value;
}

function parseStoredConfig(configJson: string): AdminCustomReportConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(configJson);
  } catch {
    throw new AppError("Report config is corrupt - please re-save the report", 422);
  }

  const result = customReportConfigSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError("Report config is invalid - please re-save the report", 422);
  }

  return result.data;
}

function parseStoredConfigForRead(configJson: string): AdminCustomReportConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(configJson);
  } catch {
    throw new AppError("Report config is corrupt - please re-save the report", 422);
  }

  const result = customReportConfigSchema.safeParse(parsed);
  if (result.success) {
    return result.data;
  }

  if (isPlainRecord(parsed) && Object.keys(parsed).length === 0) {
    return readableEmptyReportConfig;
  }

  throw new AppError("Report config is invalid - please re-save the report", 422);
}

function serializeReport(row: CustomReportRow): AdminCustomReport {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    query_type: normalizeReportQueryType(row.query_type),
    config_json: parseStoredConfigForRead(row.config_json),
    author: row.author,
    school_id: row.school_id,
    last_run_at: row.last_run_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeIncomingConfig(config: AdminCustomReportConfig): AdminCustomReportConfig {
  return customReportConfigSchema.parse(config);
}

function getColumn(
  dataset: CustomReportDatasetDefinition,
  key: string,
  label: string,
): AdminCustomReportColumnDefinition {
  const columns = dataset.columns as Record<string, AdminCustomReportColumnDefinition>;
  const column = columns[key];
  if (!column) {
    throw new AppError(`${label} '${key}' not allowed`, 400);
  }
  return column;
}

function buildReportQuery(
  config: AdminCustomReportConfig,
  schoolId: string,
): { sql: string; params: ReportQueryValue[] } {
  const dataset = adminCustomReportDatasets[config.dataset];
  const selectedColumns = config.columns.map((columnKey) => {
    const column = getColumn(dataset, columnKey, "Column");
    return `${column.sql} AS "${columnKey}"`;
  });

  const params: ReportQueryValue[] = [schoolId];
  const whereParts = [`${dataset.alias}.school_id = ?`];

  for (const [key, value] of Object.entries(config.filters ?? {})) {
    if (!(dataset.filterColumns as readonly string[]).includes(key)) {
      throw new AppError(`Filter key '${key}' not allowed on dataset '${config.dataset}'`, 400);
    }
    const column = getColumn(dataset, key, "Filter key");
    whereParts.push(`${column.sql} = ?`);
    params.push(value);
  }

  let sql = `SELECT ${selectedColumns.join(", ")} FROM ${dataset.table} ${dataset.alias} WHERE ${whereParts.join(" AND ")}`;

  if (config.group_by) {
    if (!(dataset.groupByColumns as readonly string[]).includes(config.group_by)) {
      throw new AppError(
        `group_by '${config.group_by}' not allowed on dataset '${config.dataset}'`,
        400,
      );
    }
    const column = getColumn(dataset, config.group_by, "group_by");
    sql += ` GROUP BY ${column.sql}`;
  }

  if (config.sort_by) {
    const column = getColumn(dataset, config.sort_by, "sort_by");
    const direction = REPORT_ORDER_DIRECTIONS[config.sort_dir ?? "asc"];
    sql += ` ORDER BY ${column.sql} ${direction}`;
  }

  params.push(Math.min(config.limit ?? adminCustomReportDefaultLimit, adminCustomReportMaxLimit));
  sql += " LIMIT ?";

  return { sql, params };
}

function parseCachedRows(cacheJson: string): ReportRow[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cacheJson);
  } catch {
    throw new AppError("Report cache is corrupt - run the report without cache", 422);
  }

  if (!(Array.isArray(parsed) && parsed.every(isPlainRecord))) {
    throw new AppError("Report cache is invalid - run the report without cache", 422);
  }

  return parsed;
}

async function readReport(id: string, schoolId: string): Promise<CustomReportRow | undefined> {
  return qGet<CustomReportRow>(
    `SELECT ${REPORT_COLUMNS} FROM custom_reports WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

router.get(
  "/",
  validate(customReportListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const rows = await qAll<CustomReportRow>(
      `SELECT ${REPORT_COLUMNS} FROM custom_reports WHERE school_id = ? ORDER BY created_at DESC`,
      [schoolId],
    );

    return res.json({
      status: "success",
      data: rows.map(serializeReport),
    });
  }),
);

router.post(
  "/",
  validate(customReportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as {
      name: string;
      description?: string;
      query_type?: AdminCustomReportQueryType;
      config_json: AdminCustomReportConfig;
    };
    const id = uuidv4();
    const config = normalizeIncomingConfig(body.config_json);
    const author = req.user.name || req.user.email;

    await qRun(
      `INSERT INTO custom_reports (
         id, name, description, query_type, config_json, author, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.name.trim(),
        normalizeOptionalText(body.description),
        body.query_type ?? "tabular",
        JSON.stringify(config),
        author,
        schoolId,
      ],
    );

    const row = await readReport(id, schoolId);
    if (!row) {
      throw new AppError("Report was not created", 500);
    }

    return res.status(201).json({
      status: "success",
      data: serializeReport(row),
    });
  }),
);

router.get(
  "/:id",
  validate(customReportIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await readReport(req.params.id, schoolId);
    if (!row) {
      throw new AppError("Report not found", 404);
    }

    return res.json({
      status: "success",
      data: serializeReport(row),
    });
  }),
);

router.put(
  "/:id",
  validate(customReportUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = req.body as {
      name: string;
      description?: string;
      query_type?: AdminCustomReportQueryType;
      config_json: AdminCustomReportConfig;
    };
    const config = normalizeIncomingConfig(body.config_json);
    const existing = await readReport(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Report not found", 404);
    }

    await qRun(
      `UPDATE custom_reports
         SET name = ?,
             description = ?,
             query_type = ?,
             config_json = ?,
             result_cache_json = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      [
        body.name.trim(),
        normalizeOptionalText(body.description),
        body.query_type ?? "tabular",
        JSON.stringify(config),
        req.params.id,
        schoolId,
      ],
    );

    const row = await readReport(req.params.id, schoolId);
    if (!row) {
      throw new AppError("Report not found", 404);
    }

    return res.json({
      status: "success",
      data: serializeReport(row),
    });
  }),
);

router.delete(
  "/:id",
  validate(customReportIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await readReport(req.params.id, schoolId);
    if (!existing) {
      throw new AppError("Report not found", 404);
    }
    await qRun("DELETE FROM custom_reports WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);

    return res.json({
      status: "success",
      data: { id: req.params.id },
    });
  }),
);

router.post(
  "/:id/run",
  validate(runReportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await qGet<CustomReportRunRow>(
      `SELECT ${REPORT_COLUMNS}, result_cache_json FROM custom_reports WHERE id = ? AND school_id = ?`,
      [req.params.id, schoolId],
    );

    if (!row) {
      throw new AppError("Report not found", 404);
    }

    const useCache = req.query.use_cache === "true";
    if (useCache && row.result_cache_json && row.last_run_at) {
      const cachedRows = parseCachedRows(row.result_cache_json);
      return res.json({
        status: "success",
        data: {
          rows: cachedRows,
          row_count: cachedRows.length,
          from_cache: true,
          last_run_at: row.last_run_at,
        },
      });
    }

    const storedConfig = parseStoredConfig(row.config_json);
    const limitOverride = req.query.limit === undefined ? undefined : Number(req.query.limit);
    const config = {
      ...storedConfig,
      limit: limitOverride ?? storedConfig.limit,
    };
    const { sql, params } = buildReportQuery(config, schoolId);
    const rows = await qAll<ReportRow>(sql, params);
    const runAt = new Date().toISOString();

    await qRun(
      `UPDATE custom_reports
       SET last_run_at = ?, result_cache_json = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [runAt, JSON.stringify(rows), row.id, schoolId],
    );

    return res.json({
      status: "success",
      data: {
        rows,
        row_count: rows.length,
        from_cache: false,
        last_run_at: runAt,
      },
    });
  }),
);

router.get(
  "/:id/export",
  validate(customReportExportSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const row = await readReport(req.params.id, schoolId);
    if (!row) {
      throw new AppError("Report not found", 404);
    }

    const config = parseStoredConfig(row.config_json);
    const { sql, params } = buildReportQuery(config, schoolId);
    const rows = await qAll<ReportRow>(sql, params);
    const headers = rows.length > 0 ? Object.keys(rows[0]) : config.columns;
    const csvCell = (value: unknown): string => {
      if (value === null || value === undefined) {
        return "";
      }
      const text = String(value);
      return text.includes(",") || text.includes('"') || text.includes("\n")
        ? `"${text.replace(/"/g, '""')}"`
        : text;
    };
    const lines = [
      headers.join(","),
      ...rows.map((item) => headers.map((header) => csvCell(item[header])).join(",")),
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
