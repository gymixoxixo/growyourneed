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
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminCustomReportDatasetKeys,
  adminCustomReportDatasets,
  adminCustomReportDefaultLimit,
  adminCustomReportMaxLimit,
  adminCustomReportQueryTypeLabels,
  adminCustomReportQueryTypes,
  adminCustomReportSortDirectionLabels,
  adminCustomReportSortDirections,
  type AdminCustomReportColumnDefinition,
  type AdminCustomReportDataset,
  type AdminCustomReportQueryType,
  type AdminCustomReportSortDirection,
} from "../../../../../shared/admin-custom-reports";
import {
  useCreateCustomReport,
  useUpdateCustomReport,
  type CreateReportPayload,
  type CustomReport,
  type ReportConfig,
} from "../../../../hooks/admin-school/useCustomReports";

interface NewReportModalProps {
  onClose: () => void;
  editReport?: CustomReport | null;
}

interface ReportColumnOption {
  key: string;
  label: string;
}

function isSortDirection(value: string): value is AdminCustomReportSortDirection {
  return adminCustomReportSortDirections.some((direction) => direction === value);
}

function filterValuesToStrings(
  filters: ReportConfig["filters"] | undefined,
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(filters ?? {})) {
    next[key] = String(value);
  }
  return next;
}

function columnOptions(dataset: AdminCustomReportDataset): ReportColumnOption[] {
  const columns = adminCustomReportDatasets[dataset].columns as Record<
    string,
    AdminCustomReportColumnDefinition
  >;
  return Object.entries(columns).map(([key, column]) => ({
    key,
    label: column.label,
  }));
}

function keyedOptions(
  dataset: AdminCustomReportDataset,
  keys: readonly string[],
): ReportColumnOption[] {
  const columns = adminCustomReportDatasets[dataset].columns as Record<
    string,
    AdminCustomReportColumnDefinition
  >;
  return keys
    .map((key) => {
      const column = columns[key];
      return column ? { key, label: column.label } : null;
    })
    .filter((option): option is ReportColumnOption => option !== null);
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function NewReportModal({
  onClose,
  editReport,
}: NewReportModalProps) {
  const { t } = useTranslation();
  const create = useCreateCustomReport();
  const update = useUpdateCustomReport();

  const [name, setName] = useState(editReport?.name ?? "");
  const [description, setDescription] = useState(editReport?.description ?? "");
  const [queryType, setQueryType] = useState<AdminCustomReportQueryType>(
    editReport?.query_type ?? "tabular",
  );
  const [dataset, setDataset] = useState<AdminCustomReportDataset>(
    editReport?.config_json.dataset ?? "students",
  );
  const [selectedCols, setSelectedCols] = useState<string[]>(
    editReport?.config_json.columns ?? [],
  );
  const [filters, setFilters] = useState<Record<string, string>>(
    filterValuesToStrings(editReport?.config_json.filters),
  );
  const [groupBy, setGroupBy] = useState(
    editReport?.config_json.group_by ?? "",
  );
  const [sortBy, setSortBy] = useState(editReport?.config_json.sort_by ?? "");
  const [sortDir, setSortDir] = useState<AdminCustomReportSortDirection>(
    editReport?.config_json.sort_dir ?? "asc",
  );
  const [limit, setLimit] = useState(
    String(editReport?.config_json.limit ?? adminCustomReportDefaultLimit),
  );

  const availableCols = useMemo(() => columnOptions(dataset), [dataset]);
  const availableFilters = useMemo(
    () => keyedOptions(dataset, adminCustomReportDatasets[dataset].filterColumns),
    [dataset],
  );
  const availableGroups = useMemo(
    () =>
      keyedOptions(dataset, adminCustomReportDatasets[dataset].groupByColumns),
    [dataset],
  );

  const datasetLabel = (value: AdminCustomReportDataset) =>
    t(`reports.datasets.${value}`, adminCustomReportDatasets[value].label);
  const queryTypeLabel = (value: AdminCustomReportQueryType) =>
    t(`reports.query_types.${value}`, adminCustomReportQueryTypeLabels[value]);
  const directionLabel = (value: AdminCustomReportSortDirection) =>
    t(
      `reports.sort_directions.${value}`,
      adminCustomReportSortDirectionLabels[value],
    );
  const columnLabel = (column: ReportColumnOption) =>
    t(`reports.columns.${dataset}.${column.key}`, column.label);

  function toggleColumn(key: string) {
    const nextColumns = selectedCols.includes(key)
      ? selectedCols.filter((column) => column !== key)
      : [...selectedCols, key];
    setSelectedCols(nextColumns);
    if (sortBy === key && !nextColumns.includes(key)) {
      setSortBy("");
    }
  }

  function setFilterValue(key: string, value: string) {
    setFilters((previous) => {
      if (!value) {
        const next = { ...previous };
        delete next[key];
        return next;
      }
      return { ...previous, [key]: value };
    });
  }

  function handleDatasetChange(nextDataset: AdminCustomReportDataset) {
    setDataset(nextDataset);
    setSelectedCols([]);
    setFilters({});
    setGroupBy("");
    setSortBy("");
  }

  async function handleSubmit() {
    const trimmedName = name.trim();
    const parsedLimit = Number(limit);

    if (!trimmedName) {
      toast.error(t("reports.name_required", "Report name is required"));
      return;
    }
    if (selectedCols.length === 0) {
      toast.error(t("reports.columns_required", "Select at least one column"));
      return;
    }
    if (
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 1 ||
      parsedLimit > adminCustomReportMaxLimit
    ) {
      toast.error(
        t("reports.limit_invalid", {
          defaultValue: "Row limit must be between 1 and {{max}}",
          max: adminCustomReportMaxLimit,
        }),
      );
      return;
    }

    const config: ReportConfig = {
      dataset,
      columns: selectedCols,
      filters: Object.keys(filters).length ? filters : undefined,
      group_by: groupBy || undefined,
      sort_by: sortBy || undefined,
      sort_dir: sortDir,
      limit: parsedLimit,
    };

    const payload: CreateReportPayload = {
      name: trimmedName,
      description: description.trim() || undefined,
      query_type: queryType,
      config_json: config,
    };

    try {
      if (editReport) {
        await update.mutateAsync({ id: editReport.id, ...payload });
        toast.success(t("reports.updated", "Report updated"));
      } else {
        await create.mutateAsync(payload);
        toast.success(t("reports.created", "Report created"));
      }
      onClose();
    } catch (error) {
      toast.error(
        getErrorMessage(
          error,
          t("reports.save_failed", "Failed to save report"),
        ),
      );
    }
  }

  const isSaving = create.isPending || update.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-8 py-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-100 p-2.5">
              <FileText className="h-5 w-5 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {editReport
                  ? t("reports.edit_report", "Edit Report")
                  : t("reports.new_report", "New Custom Report")}
              </h2>
              <p className="text-xs text-gray-500">
                {t("reports.configure_query", "Configure your data query")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 transition-colors hover:bg-gray-100"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-8 py-6">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                {t("reports.report_name_required", "Report Name *")}
              </label>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t(
                  "reports.name_placeholder",
                  "e.g. Monthly Student Grades",
                )}
                className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                {t("common.description", "Description")}
              </label>
              <input
                type="text"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t(
                  "reports.description_placeholder",
                  "Optional description",
                )}
                className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              <span className="flex items-center gap-1.5">
                <BarChart2 className="h-4 w-4" />
                {t("reports.output_type", "Output Type")}
              </span>
            </label>
            <div className="flex flex-wrap gap-2">
              {adminCustomReportQueryTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setQueryType(type)}
                  className={`rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                    queryType === type
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-indigo-300"
                  }`}
                >
                  {queryTypeLabel(type)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              <span className="flex items-center gap-1.5">
                <Database className="h-4 w-4" />
                {t("reports.dataset", "Dataset")}
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {adminCustomReportDatasetKeys.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleDatasetChange(key)}
                  className={`rounded-xl border px-3 py-2 text-center text-sm font-medium transition-colors ${
                    dataset === key
                      ? "border-indigo-600 bg-indigo-600 text-white"
                      : "border-gray-200 bg-white text-gray-700 hover:border-indigo-300"
                  }`}
                >
                  {datasetLabel(key)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              <span className="flex items-center gap-1.5">
                <Layers className="h-4 w-4" />
                {t("reports.columns_required_label", "Columns *")}
                <span className="font-normal text-gray-400">
                  {t("reports.columns_selected", {
                    defaultValue: "({{count}} selected)",
                    count: selectedCols.length,
                  })}
                </span>
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
              {availableCols.map((column) => (
                <button
                  key={column.key}
                  type="button"
                  onClick={() => toggleColumn(column.key)}
                  className={`rounded-xl border px-3 py-2 text-start text-sm transition-colors ${
                    selectedCols.includes(column.key)
                      ? "border-indigo-300 bg-indigo-50 font-medium text-indigo-700"
                      : "border-gray-200 bg-white text-gray-600 hover:border-indigo-200"
                  }`}
                >
                  {columnLabel(column)}
                </button>
              ))}
            </div>
          </div>

          {availableFilters.length > 0 && (
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <Filter className="h-4 w-4" />
                  {t("reports.filters", "Filters")}
                  <span className="font-normal text-gray-400">
                    {t("common.optional", "(optional)")}
                  </span>
                </span>
              </label>
              <div className="space-y-2">
                {availableFilters.map((filter) => (
                  <div key={filter.key} className="flex items-center gap-3">
                    <span className="w-28 shrink-0 text-sm text-gray-600">
                      {columnLabel(filter)}
                    </span>
                    <input
                      type="text"
                      placeholder={t("reports.filter_placeholder", {
                        defaultValue: "Filter by {{label}}...",
                        label: columnLabel(filter),
                      })}
                      value={filters[filter.key] ?? ""}
                      onChange={(event) =>
                        setFilterValue(filter.key, event.target.value)
                      }
                      className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <Layers className="h-4 w-4" />
                  {t("reports.group_by", "Group By")}
                </span>
              </label>
              <select
                value={groupBy}
                onChange={(event) => setGroupBy(event.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">{t("reports.none", "None")}</option>
                {availableGroups.map((group) => (
                  <option key={group.key} value={group.key}>
                    {columnLabel(group)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                <span className="flex items-center gap-1.5">
                  <SortAsc className="h-4 w-4" />
                  {t("reports.sort_by", "Sort By")}
                </span>
              </label>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">{t("reports.none", "None")}</option>
                {selectedCols.map((columnKey) => {
                  const column = availableCols.find(
                    (option) => option.key === columnKey,
                  );
                  return (
                    <option key={columnKey} value={columnKey}>
                      {column ? columnLabel(column) : columnKey}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-gray-700">
                {t("reports.direction", "Direction")}
              </label>
              <select
                value={sortDir}
                onChange={(event) => {
                  if (isSortDirection(event.target.value)) {
                    setSortDir(event.target.value);
                  }
                }}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {adminCustomReportSortDirections.map((direction) => (
                  <option key={direction} value={direction}>
                    {directionLabel(direction)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-gray-700">
              {t("reports.row_limit", "Row Limit")}
            </label>
            <input
              type="number"
              min={1}
              max={adminCustomReportMaxLimit}
              step={1}
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              className="w-32 rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span className="ms-2 text-xs text-gray-400">
              {t("reports.max_limit", {
                defaultValue: "(max {{max}})",
                max: adminCustomReportMaxLimit,
              })}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 px-8 py-5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gray-100 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={isSaving || selectedCols.length === 0 || !name.trim()}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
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
