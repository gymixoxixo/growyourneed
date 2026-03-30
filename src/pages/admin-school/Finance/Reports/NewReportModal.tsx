import {
  BarChart2,
  Database,
  FileText,
  Filter,
  Layers,
  Loader2,
  Plus,
  SortAsc,
  X,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import toast from "react-hot-toast";
import type {
  CreateReportPayload,
  QueryType,
  ReportConfig,
  ReportDataset,
} from "../../../../hooks/admin-school/useCustomReports";
import {
  useCreateCustomReport,
  useUpdateCustomReport,
  type CustomReport,
} from "../../../../hooks/admin-school/useCustomReports";

// ── Dataset column definitions (mirrors backend whitelist) ──────────────────

const DATASET_COLUMNS: Record<ReportDataset, { key: string; label: string }[]> = {
  students: [
    { key: "id", label: "ID" },
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "grade", label: "Grade" },
    { key: "status", label: "Status" },
    { key: "date_of_birth", label: "Date of Birth" },
    { key: "enrollment_date", label: "Enrollment Date" },
    { key: "created_at", label: "Created At" },
  ],
  attendance: [
    { key: "id", label: "ID" },
    { key: "student_id", label: "Student ID" },
    { key: "date", label: "Date" },
    { key: "status", label: "Status" },
    { key: "subject", label: "Subject" },
    { key: "created_at", label: "Created At" },
  ],
  invoices: [
    { key: "id", label: "ID" },
    { key: "student_id", label: "Student ID" },
    { key: "amount", label: "Amount" },
    { key: "status", label: "Status" },
    { key: "due_date", label: "Due Date" },
    { key: "description", label: "Description" },
    { key: "created_at", label: "Created At" },
  ],
  grades: [
    { key: "id", label: "ID" },
    { key: "student_id", label: "Student ID" },
    { key: "subject", label: "Subject" },
    { key: "score", label: "Score" },
    { key: "grade", label: "Grade Letter" },
    { key: "created_at", label: "Created At" },
  ],
  users: [
    { key: "id", label: "ID" },
    { key: "name", label: "Name" },
    { key: "email", label: "Email" },
    { key: "role", label: "Role" },
    { key: "created_at", label: "Created At" },
  ],
  enrollments: [
    { key: "id", label: "ID" },
    { key: "student_id", label: "Student ID" },
    { key: "course_id", label: "Course ID" },
    { key: "status", label: "Status" },
    { key: "created_at", label: "Created At" },
  ],
};

const DATASET_FILTERS: Record<ReportDataset, { key: string; label: string }[]> = {
  students: [
    { key: "grade", label: "Grade" },
    { key: "status", label: "Status" },
  ],
  attendance: [
    { key: "status", label: "Status" },
    { key: "subject", label: "Subject" },
    { key: "date", label: "Date" },
  ],
  invoices: [
    { key: "status", label: "Status" },
    { key: "due_date", label: "Due Date" },
  ],
  grades: [
    { key: "subject", label: "Subject" },
    { key: "grade", label: "Grade Letter" },
  ],
  users: [{ key: "role", label: "Role" }],
  enrollments: [
    { key: "status", label: "Status" },
    { key: "course_id", label: "Course ID" },
  ],
};

const QUERY_TYPES: { value: QueryType; label: string }[] = [
  { value: "tabular", label: "Table" },
  { value: "chart", label: "Chart" },
  { value: "kpi", label: "KPI Card" },
  { value: "crosstab", label: "Crosstab" },
];

const DATASETS: { value: ReportDataset; label: string }[] = [
  { value: "students", label: "Students" },
  { value: "attendance", label: "Attendance" },
  { value: "invoices", label: "Invoices" },
  { value: "grades", label: "Grades" },
  { value: "users", label: "Users" },
  { value: "enrollments", label: "Enrollments" },
];

// ── Props ─────────────────────────────────────────────────────────────────────

interface NewReportModalProps {
  onClose: () => void;
  editReport?: CustomReport | null;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function NewReportModal({ onClose, editReport }: NewReportModalProps) {
  const { t } = useTranslation();
  const create = useCreateCustomReport();
  const update = useUpdateCustomReport();

  const [name, setName] = useState(editReport?.name ?? "");
  const [description, setDescription] = useState(editReport?.description ?? "");
  const [queryType, setQueryType] = useState<QueryType>(
    editReport?.query_type ?? "tabular",
  );
  const [dataset, setDataset] = useState<ReportDataset>(
    editReport?.config_json?.dataset ?? "students",
  );
  const [selectedCols, setSelectedCols] = useState<string[]>(
    editReport?.config_json?.columns ?? [],
  );
  const [filters, setFilters] = useState<Record<string, string>>(
    (editReport?.config_json?.filters as Record<string, string>) ?? {},
  );
  const [groupBy, setGroupBy] = useState(
    editReport?.config_json?.group_by ?? "",
  );
  const [sortBy, setSortBy] = useState(editReport?.config_json?.sort_by ?? "");
  const [sortDir, setSortDir] = useState<"asc" | "desc">(
    editReport?.config_json?.sort_dir ?? "asc",
  );
  const [limit, setLimit] = useState(
    editReport?.config_json?.limit ?? 100,
  );

  const availableCols = DATASET_COLUMNS[dataset] ?? [];
  const availableFilters = DATASET_FILTERS[dataset] ?? [];

  function toggleColumn(key: string) {
    setSelectedCols((prev) =>
      prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key],
    );
  }

  function setFilterValue(key: string, val: string) {
    setFilters((prev) => {
      if (!val) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: val };
    });
  }

  // When dataset changes, reset dependent fields
  function handleDatasetChange(d: ReportDataset) {
    setDataset(d);
    setSelectedCols([]);
    setFilters({});
    setGroupBy("");
    setSortBy("");
  }

  async function handleSubmit() {
    if (!name.trim()) {
      toast.error("Report name is required");
      return;
    }
    if (selectedCols.length === 0) {
      toast.error("Select at least one column");
      return;
    }

    const config: ReportConfig = {
      dataset,
      columns: selectedCols,
      filters: Object.keys(filters).length ? filters : undefined,
      group_by: groupBy || undefined,
      sort_by: sortBy || undefined,
      sort_dir: sortDir,
      limit,
    };

    const payload: CreateReportPayload = {
      name: name.trim(),
      description: description.trim() || undefined,
      query_type: queryType,
      config_json: config,
    };

    try {
      if (editReport) {
        await update.mutateAsync({ id: editReport.id, ...payload });
        toast.success("Report updated");
      } else {
        await create.mutateAsync(payload);
        toast.success("Report created");
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to save report";
      toast.error(msg);
    }
  }

  const isSaving = create.isPending || update.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-100 rounded-xl">
              <FileText className="w-5 h-5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {editReport ? t("reports.edit_report", "Edit Report") : t("reports.new_report", "New Custom Report")}
              </h2>
              <p className="text-xs text-gray-500">
                {t("reports.configure_query", "Configure your data query")}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-6">
          {/* Name & description */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t("reports.report_name", "Report Name")} *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("reports.name_placeholder", "e.g. Monthly Student Grades")}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t("common.description", "Description")}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("reports.description_placeholder", "Optional description")}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Query type */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <span className="flex items-center gap-1.5">
                <BarChart2 className="w-4 h-4" />
                {t("reports.output_type", "Output Type")}
              </span>
            </label>
            <div className="flex gap-2 flex-wrap">
              {QUERY_TYPES.map((qt) => (
                <button
                  key={qt.value}
                  onClick={() => setQueryType(qt.value)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                    queryType === qt.value
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-gray-700 border-gray-200 hover:border-indigo-300"
                  }`}
                >
                  {qt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dataset */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <span className="flex items-center gap-1.5">
                <Database className="w-4 h-4" />
                {t("reports.dataset", "Dataset")}
              </span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {DATASETS.map((d) => (
                <button
                  key={d.value}
                  onClick={() => handleDatasetChange(d.value)}
                  className={`px-3 py-2 rounded-xl text-sm font-medium border text-center transition-colors ${
                    dataset === d.value
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-gray-700 border-gray-200 hover:border-indigo-300"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Column selection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <span className="flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                {t("reports.columns", "Columns")} *
                <span className="text-gray-400 font-normal">({selectedCols.length} selected)</span>
              </span>
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {availableCols.map((col) => (
                <button
                  key={col.key}
                  onClick={() => toggleColumn(col.key)}
                  className={`px-3 py-2 rounded-xl text-sm border text-left transition-colors ${
                    selectedCols.includes(col.key)
                      ? "bg-indigo-50 text-indigo-700 border-indigo-300 font-medium"
                      : "bg-white text-gray-600 border-gray-200 hover:border-indigo-200"
                  }`}
                >
                  {col.label}
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          {availableFilters.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                <span className="flex items-center gap-1.5">
                  <Filter className="w-4 h-4" />
                  {t("reports.filters", "Filters")}
                  <span className="text-gray-400 font-normal">(optional)</span>
                </span>
              </label>
              <div className="space-y-2">
                {availableFilters.map((f) => (
                  <div key={f.key} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 w-28 shrink-0">{f.label}</span>
                    <input
                      type="text"
                      placeholder={`Filter by ${f.label}...`}
                      value={filters[f.key] ?? ""}
                      onChange={(e) => setFilterValue(f.key, e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sort & Group */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                <span className="flex items-center gap-1.5">
                  <SortAsc className="w-4 h-4" />
                  {t("reports.sort_by", "Sort By")}
                </span>
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="">{t("reports.none", "None")}</option>
                {selectedCols.map((c) => (
                  <option key={c} value={c}>
                    {availableCols.find((col) => col.key === c)?.label ?? c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                {t("reports.direction", "Direction")}
              </label>
              <select
                value={sortDir}
                onChange={(e) => setSortDir(e.target.value as "asc" | "desc")}
                className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              >
                <option value="asc">{t("reports.ascending", "Ascending")}</option>
                <option value="desc">{t("reports.descending", "Descending")}</option>
              </select>
            </div>
          </div>

          {/* Limit */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1.5">
              {t("reports.row_limit", "Row Limit")}
            </label>
            <input
              type="number"
              min={1}
              max={1000}
              value={limit}
              onChange={(e) => setLimit(Math.min(1000, Math.max(1, Number(e.target.value))))}
              className="w-32 px-3 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span className="text-xs text-gray-400 ml-2">(max 1000)</span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-8 py-5 border-t border-gray-100 flex justify-end gap-3 shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSaving || selectedCols.length === 0 || !name.trim()}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors flex items-center gap-2 shadow-lg shadow-indigo-500/25"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            {editReport
              ? t("common.save_changes", "Save Changes")
              : t("reports.create_report", "Create Report")}
          </button>
        </div>
      </div>
    </div>
  );
}