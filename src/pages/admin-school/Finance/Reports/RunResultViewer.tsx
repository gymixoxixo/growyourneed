import { TrendingUp } from "lucide-react";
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
import type {
  QueryType,
  ReportConfig,
  ReportRunResult,
} from "../../../../hooks/admin-school/useCustomReports";

// ── Shared chart constants ────────────────────────────────────────────────────
const PALETTE = [
  "#4F46E5",
  "#06B6D4",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
];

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

// ── Helpers ───────────────────────────────────────────────────────────────────

function isNumeric(v: unknown): boolean {
  return (
    typeof v === "number" ||
    (typeof v === "string" && v !== "" && !isNaN(Number(v)))
  );
}

/** Pick the first string-typed column as the category axis key. */
function detectCategoryKey(rows: Record<string, unknown>[]): string | null {
  if (rows.length === 0) return null;
  const keys = Object.keys(rows[0]);
  return keys.find((k) => typeof rows[0][k] === "string") ?? keys[0] ?? null;
}

/** Return all numeric column keys from the first row. */
function detectNumericKeys(rows: Record<string, unknown>[]): string[] {
  if (rows.length === 0) return [];
  return Object.keys(rows[0]).filter((k) => isNumeric(rows[0][k]));
}

// ── Tabular view ──────────────────────────────────────────────────────────────

function TabularView({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-300">
        <TrendingUp className="w-8 h-8 mb-2" />
        <span className="text-sm">No rows returned</span>
      </div>
    );
  }
  const headers = Object.keys(rows[0]);
  return (
    <div className="overflow-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                className="text-start px-3 py-2.5 font-semibold text-gray-600 border-b border-gray-100 bg-gray-50 uppercase tracking-wide text-xs whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50">
              {headers.map((h) => (
                <td
                  key={h}
                  className="px-3 py-2.5 text-gray-700 whitespace-nowrap"
                >
                  {row[h] === null || row[h] === undefined ? (
                    <span className="text-gray-300">—</span>
                  ) : (
                    String(row[h])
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

// ── Chart view ────────────────────────────────────────────────────────────────

function ChartView({
  rows,
  config,
}: {
  rows: Record<string, unknown>[];
  config: ReportConfig;
}) {
  const categoryKey = config.group_by ?? detectCategoryKey(rows) ?? "";
  const numericKeys = detectNumericKeys(rows).filter((k) => k !== categoryKey);

  if (rows.length === 0 || numericKeys.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-300">
        <TrendingUp className="w-8 h-8 mb-2" />
        <span className="text-sm">Not enough numeric data to render chart</span>
      </div>
    );
  }

  // Normalise to numbers so Recharts renders correctly
  const chartData = rows.map((row) => {
    const entry: Record<string, string | number> = {
      [categoryKey]: String(row[categoryKey] ?? ""),
    };
    numericKeys.forEach((k) => {
      entry[k] =
        typeof row[k] === "number" ? (row[k] as number) : Number(row[k]);
    });
    return entry;
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart
        data={chartData}
        margin={{ top: 4, right: 4, left: -10, bottom: 0 }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="#F3F4F6"
          vertical={false}
        />
        <XAxis
          dataKey={categoryKey}
          tick={{ ...AXIS_TICK, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          dy={8}
        />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
        <Tooltip {...CHART_STYLE} />
        {numericKeys.length > 1 && (
          <Legend wrapperStyle={{ fontSize: 11, fontWeight: 600 }} />
        )}
        {numericKeys.map((key, i) => (
          <Bar
            key={key}
            dataKey={key}
            name={key}
            fill={PALETTE[i % PALETTE.length]}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

// ── KPI view ──────────────────────────────────────────────────────────────────

function KpiView({ rows }: { rows: Record<string, unknown>[] }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-300">
        <TrendingUp className="w-8 h-8 mb-2" />
        <span className="text-sm">No data returned</span>
      </div>
    );
  }

  // For KPI display: show first row's values as big number cards, one per column.
  const firstRow = rows[0];
  const entries = Object.entries(firstRow);

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {entries.map(([key, value], i) => (
        <div
          key={key}
          className="bg-gray-50 rounded-2xl border border-gray-100 p-5 flex flex-col gap-1"
        >
          <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
            {key}
          </p>
          <p
            className="text-2xl font-bold leading-tight"
            style={{ color: PALETTE[i % PALETTE.length] }}
          >
            {value === null || value === undefined ? "—" : String(value)}
          </p>
        </div>
      ))}
    </div>
  );
}

// ── Crosstab view ─────────────────────────────────────────────────────────────

function CrosstabView({
  rows,
  config,
}: {
  rows: Record<string, unknown>[];
  config: ReportConfig;
}) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-300">
        <TrendingUp className="w-8 h-8 mb-2" />
        <span className="text-sm">No data returned</span>
      </div>
    );
  }

  // For crosstab: render a pivot using group_by as row key.
  // group_by column → row header, remaining columns → column headers.
  const groupKey = config.group_by ?? Object.keys(rows[0])[0] ?? "";
  const valueKeys = Object.keys(rows[0]).filter((k) => k !== groupKey);

  return (
    <div className="overflow-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr>
            <th className="text-start px-3 py-2.5 bg-indigo-50 text-indigo-700 border-b border-gray-100 text-xs font-bold uppercase tracking-wide whitespace-nowrap">
              {groupKey}
            </th>
            {valueKeys.map((k) => (
              <th
                key={k}
                className="text-end px-3 py-2.5 bg-gray-50 text-gray-600 border-b border-gray-100 text-xs font-semibold uppercase tracking-wide whitespace-nowrap"
              >
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-gray-50 hover:bg-gray-50/50">
              <td className="px-3 py-2.5 font-semibold text-gray-800 whitespace-nowrap">
                {row[groupKey] === null || row[groupKey] === undefined
                  ? "—"
                  : String(row[groupKey])}
              </td>
              {valueKeys.map((k) => (
                <td
                  key={k}
                  className="px-3 py-2.5 text-end text-gray-700 whitespace-nowrap"
                >
                  {row[k] === null || row[k] === undefined ? (
                    <span className="text-gray-300">—</span>
                  ) : (
                    String(row[k])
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

// ── Main component ─────────────────────────────────────────────────────────────

interface RunResultViewerProps {
  result: ReportRunResult;
  queryType: QueryType;
  config: ReportConfig;
  onClose: () => void;
}

export default function RunResultViewer({
  result,
  queryType,
  config,
  onClose,
}: RunResultViewerProps) {
  function formatDate(iso: string | null): string {
    if (!iso) return "—";
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-5 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Report Results</h2>
            <p className="text-xs text-gray-500">
              {result.row_count} rows
              {result.from_cache && (
                <span className="ml-2 text-amber-600">(cached)</span>
              )}{" "}
              · run at {formatDate(result.last_run_at)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-lg capitalize">
              {queryType}
            </span>
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
            >
              Close
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto px-8 py-6">
          {queryType === "chart" && (
            <ChartView rows={result.rows} config={config} />
          )}
          {queryType === "kpi" && <KpiView rows={result.rows} />}
          {queryType === "crosstab" && (
            <CrosstabView rows={result.rows} config={config} />
          )}
          {queryType === "tabular" && <TabularView rows={result.rows} />}
        </div>
      </div>
    </div>
  );
}
