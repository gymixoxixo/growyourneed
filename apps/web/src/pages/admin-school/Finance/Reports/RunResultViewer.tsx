import { TrendingUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type AdminCustomReportConfig,
  type AdminCustomReportQueryType,
  type AdminCustomReportRunResult,
  adminCustomReportQueryTypeLabels,
} from "../../../../../shared/admin-custom-reports";

const PALETTE = ["#4F46E5", "#06B6D4", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899"];

const CHART_STYLE = {
  contentStyle: {
    backgroundColor: "#fff",
    borderColor: "#F3F4F6",
    borderRadius: "16px",
    color: "#111827",
    boxShadow: "0 10px 25px -5px rgba(0,0,0,0.08)",
  },
  itemStyle: { color: "#111827", fontWeight: 600 as const },
};

const AXIS_TICK = { fill: "#9CA3AF", fontSize: 11, fontWeight: 600 as const };

function isNumeric(value: unknown): boolean {
  return (
    typeof value === "number" ||
    (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value)))
  );
}

function detectCategoryKey(rows: Record<string, unknown>[]): string | null {
  if (rows.length === 0) {
    return null;
  }
  const keys = Object.keys(rows[0]);
  return keys.find((key) => typeof rows[0][key] === "string") ?? keys[0] ?? null;
}

function detectNumericKeys(rows: Record<string, unknown>[]): string[] {
  if (rows.length === 0) {
    return [];
  }
  return Object.keys(rows[0]).filter((key) => isNumeric(rows[0][key]));
}

function keyedRows(
  rows: Record<string, unknown>[],
): Array<{ key: string; row: Record<string, unknown> }> {
  const seen = new Map<string, number>();

  return rows.map((row) => {
    const signature = Object.entries(row)
      .map(([key, value]) => `${key}:${String(value)}`)
      .join("|");
    const duplicateCount = seen.get(signature) ?? 0;
    seen.set(signature, duplicateCount + 1);

    return {
      key: duplicateCount === 0 ? signature : `${signature}|duplicate:${duplicateCount}`,
      row,
    };
  });
}

function EmptyResult({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-300">
      <TrendingUp className="mb-2 h-8 w-8" />
      <span className="text-sm">{message}</span>
    </div>
  );
}

function TabularView({ rows }: { rows: Record<string, unknown>[] }) {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");

  if (rows.length === 0) {
    return <EmptyResult message={t("reports.no_rows_returned", "No rows returned")} />;
  }

  const headers = Object.keys(rows[0]);
  return (
    <div className="overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="whitespace-nowrap border-b border-gray-100 bg-gray-50 px-3 py-2.5 text-start text-xs font-semibold uppercase tracking-wide text-gray-600"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keyedRows(rows).map(({ key, row }) => (
            <tr key={key} className="border-b border-gray-50 hover:bg-gray-50/50">
              {headers.map((header) => (
                <td key={header} className="whitespace-nowrap px-3 py-2.5 text-gray-700">
                  {row[header] === null || row[header] === undefined ? (
                    <span className="text-gray-300">{notAvailable}</span>
                  ) : (
                    String(row[header])
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartView({
  rows,
  config,
}: {
  rows: Record<string, unknown>[];
  config: AdminCustomReportConfig;
}) {
  const { t } = useTranslation();
  const categoryKey = config.group_by ?? detectCategoryKey(rows) ?? "";
  const numericKeys = detectNumericKeys(rows).filter((key) => key !== categoryKey);

  if (rows.length === 0 || numericKeys.length === 0) {
    return (
      <EmptyResult
        message={t("reports.not_enough_numeric_data", "Not enough numeric data to render chart")}
      />
    );
  }

  const chartData = rows.map((row) => {
    const entry: Record<string, string | number> = {
      [categoryKey]: String(row[categoryKey] ?? ""),
    };
    for (const key of numericKeys) {
      const value = row[key];
      entry[key] = typeof value === "number" ? value : Number(value);
    }
    return entry;
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" vertical={false} />
        <XAxis
          dataKey={categoryKey}
          tick={{ ...AXIS_TICK, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          dy={8}
        />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
        <Tooltip {...CHART_STYLE} />
        {numericKeys.length > 1 && <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />}
        {numericKeys.map((key, index) => (
          <Bar
            key={key}
            dataKey={key}
            name={key}
            fill={PALETTE[index % PALETTE.length]}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

function KpiView({ rows }: { rows: Record<string, unknown>[] }) {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");

  if (rows.length === 0) {
    return <EmptyResult message={t("reports.no_data_returned", "No data returned")} />;
  }

  const firstRow = rows[0];
  const entries = Object.entries(firstRow);

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {entries.map(([key, value], index) => (
        <div
          key={key}
          className="flex flex-col gap-1 rounded-2xl border border-gray-100 bg-gray-50 p-5"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{key}</p>
          <p
            className="text-2xl font-bold leading-tight"
            style={{ color: PALETTE[index % PALETTE.length] }}
          >
            {value === null || value === undefined ? notAvailable : String(value)}
          </p>
        </div>
      ))}
    </div>
  );
}

function CrosstabView({
  rows,
  config,
}: {
  rows: Record<string, unknown>[];
  config: AdminCustomReportConfig;
}) {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");

  if (rows.length === 0) {
    return <EmptyResult message={t("reports.no_data_returned", "No data returned")} />;
  }

  const groupKey = config.group_by ?? Object.keys(rows[0])[0] ?? "";
  const valueKeys = Object.keys(rows[0]).filter((key) => key !== groupKey);

  return (
    <div className="overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="whitespace-nowrap border-b border-gray-100 bg-indigo-50 px-3 py-2.5 text-start text-xs font-bold uppercase tracking-wide text-indigo-700">
              {groupKey}
            </th>
            {valueKeys.map((key) => (
              <th
                key={key}
                className="whitespace-nowrap border-b border-gray-100 bg-gray-50 px-3 py-2.5 text-end text-xs font-semibold uppercase tracking-wide text-gray-600"
              >
                {key}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keyedRows(rows).map(({ key, row }) => (
            <tr key={key} className="border-b border-gray-50 hover:bg-gray-50/50">
              <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-gray-800">
                {row[groupKey] === null || row[groupKey] === undefined
                  ? notAvailable
                  : String(row[groupKey])}
              </td>
              {valueKeys.map((key) => (
                <td key={key} className="whitespace-nowrap px-3 py-2.5 text-end text-gray-700">
                  {row[key] === null || row[key] === undefined ? (
                    <span className="text-gray-300">{notAvailable}</span>
                  ) : (
                    String(row[key])
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface RunResultViewerProps {
  result: AdminCustomReportRunResult;
  queryType: AdminCustomReportQueryType;
  config: AdminCustomReportConfig;
  onClose: () => void;
}

export default function RunResultViewer({
  result,
  queryType,
  config,
  onClose,
}: RunResultViewerProps) {
  const { t } = useTranslation();
  const notAvailable = t("common.not_available", "-");
  const formatDate = (iso: string | null): string => {
    if (!iso) {
      return notAvailable;
    }
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) {
      return notAvailable;
    }
    return date.toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };
  const queryTypeLabel = t(
    `reports.query_types.${queryType}`,
    adminCustomReportQueryTypeLabels[queryType],
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-8 py-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {t("reports.results_title", "Report Results")}
            </h2>
            <p className="text-xs text-gray-500">
              {t("reports.result_rows", {
                defaultValue: "{{count}} rows",
                count: result.row_count,
              })}
              {result.from_cache && (
                <span className="ms-2 text-amber-600">{t("reports.cached", "(cached)")}</span>
              )}
              <span className="mx-2" aria-hidden="true">
                |
              </span>
              {t("reports.run_at", {
                defaultValue: "run at {{date}}",
                date: formatDate(result.last_run_at),
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
              {queryTypeLabel}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
            >
              {t("common.close", "Close")}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-8 py-6">
          {queryType === "chart" && <ChartView rows={result.rows} config={config} />}
          {queryType === "kpi" && <KpiView rows={result.rows} />}
          {queryType === "crosstab" && <CrosstabView rows={result.rows} config={config} />}
          {queryType === "tabular" && <TabularView rows={result.rows} />}
        </div>
      </div>
    </div>
  );
}
