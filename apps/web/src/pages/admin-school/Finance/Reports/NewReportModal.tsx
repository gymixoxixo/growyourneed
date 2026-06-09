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
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useId,
  useMemo,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminCustomReportColumnDefinition,
  type AdminCustomReportDataset,
  type AdminCustomReportQueryType,
  type AdminCustomReportSortDirection,
  adminCustomReportDatasetKeys,
  adminCustomReportDatasets,
  adminCustomReportDefaultLimit,
  adminCustomReportMaxLimit,
  adminCustomReportQueryTypeLabels,
  adminCustomReportQueryTypes,
  adminCustomReportSortDirectionLabels,
  adminCustomReportSortDirections,
} from "../../../../../shared/admin-custom-reports";
import {
  type CreateReportPayload,
  type CustomReport,
  type ReportConfig,
  useCreateCustomReport,
  useUpdateCustomReport,
} from "../../../../hooks/admin-school/useCustomReports";

interface NewReportModalProps {
  onClose: () => void;
  editReport?: CustomReport | null;
}

interface ReportColumnOption {
  key: string;
  label: string;
}

interface ReportFormState {
  name: string;
  description: string;
  queryType: AdminCustomReportQueryType;
  dataset: AdminCustomReportDataset;
  selectedCols: string[];
  filters: Record<string, string>;
  groupBy: string;
  sortBy: string;
  sortDir: AdminCustomReportSortDirection;
  limit: string;
}

interface ReportFieldIds {
  name: string;
  description: string;
  groupBy: string;
  sortBy: string;
  sortDir: string;
  limit: string;
}

interface NewReportController {
  editReport?: CustomReport | null;
  form: ReportFormState;
  fieldIds: ReportFieldIds;
  availableCols: ReportColumnOption[];
  availableFilters: ReportColumnOption[];
  availableGroups: ReportColumnOption[];
  isSaving: boolean;
  close: () => void;
  submit: () => Promise<void>;
  setField: SetReportField;
  toggleColumn: (key: string) => void;
  setFilterValue: (key: string, value: string) => void;
  changeDataset: (dataset: AdminCustomReportDataset) => void;
  datasetLabel: (dataset: AdminCustomReportDataset) => string;
  queryTypeLabel: (type: AdminCustomReportQueryType) => string;
  directionLabel: (direction: AdminCustomReportSortDirection) => string;
  columnLabel: (column: ReportColumnOption) => string;
}

type SetReportField = <K extends keyof ReportFormState>(
  field: K,
  value: ReportFormState[K],
) => void;

type ReportPayloadResult =
  | { status: "success"; payload: CreateReportPayload }
  | { status: "error"; message: string };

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
  return Object.entries(columns).map(([key, column]) => ({ key, label: column.label }));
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

export default function NewReportModal({ onClose, editReport }: NewReportModalProps) {
  const controller = useNewReportController({ onClose, editReport });

  return <NewReportDialog controller={controller} />;
}

function useNewReportController({ onClose, editReport }: NewReportModalProps): NewReportController {
  const { t } = useTranslation();
  const create = useCreateCustomReport();
  const update = useUpdateCustomReport();
  const fieldIds = useReportFieldIds();
  const [form, setForm] = useState<ReportFormState>(() => initialReportForm(editReport));
  const availableCols = useMemo(() => columnOptions(form.dataset), [form.dataset]);
  const availableFilters = useMemo(
    () => keyedOptions(form.dataset, adminCustomReportDatasets[form.dataset].filterColumns),
    [form.dataset],
  );
  const availableGroups = useMemo(
    () => keyedOptions(form.dataset, adminCustomReportDatasets[form.dataset].groupByColumns),
    [form.dataset],
  );
  const setField: SetReportField = (field, value) =>
    setForm((current) => ({ ...current, [field]: value }));

  return {
    editReport,
    form,
    fieldIds,
    availableCols,
    availableFilters,
    availableGroups,
    isSaving: create.isPending || update.isPending,
    close: onClose,
    submit: () => submitReportForm({ form, editReport, create, update, onClose, t }),
    setField,
    toggleColumn: (key) => toggleReportColumn(key, setForm),
    setFilterValue: (key, value) => updateFilterValue(key, value, setForm),
    changeDataset: (dataset) => changeReportDataset(dataset, setForm),
    datasetLabel: (dataset) =>
      t(`reports.datasets.${dataset}`, adminCustomReportDatasets[dataset].label),
    queryTypeLabel: (type) =>
      t(`reports.query_types.${type}`, adminCustomReportQueryTypeLabels[type]),
    directionLabel: (direction) =>
      t(`reports.sort_directions.${direction}`, adminCustomReportSortDirectionLabels[direction]),
    columnLabel: (column) => t(`reports.columns.${form.dataset}.${column.key}`, column.label),
  };
}

function useReportFieldIds(): ReportFieldIds {
  const uid = useId();

  return {
    name: `${uid}-name`,
    description: `${uid}-description`,
    groupBy: `${uid}-group-by`,
    sortBy: `${uid}-sort-by`,
    sortDir: `${uid}-sort-direction`,
    limit: `${uid}-limit`,
  };
}

function initialReportForm(editReport?: CustomReport | null): ReportFormState {
  return {
    name: editReport?.name ?? "",
    description: editReport?.description ?? "",
    queryType: editReport?.query_type ?? "tabular",
    dataset: editReport?.config_json.dataset ?? "students",
    selectedCols: editReport?.config_json.columns ?? [],
    filters: filterValuesToStrings(editReport?.config_json.filters),
    groupBy: editReport?.config_json.group_by ?? "",
    sortBy: editReport?.config_json.sort_by ?? "",
    sortDir: editReport?.config_json.sort_dir ?? "asc",
    limit: String(editReport?.config_json.limit ?? adminCustomReportDefaultLimit),
  };
}

function NewReportDialog({ controller }: { controller: NewReportController }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        <ReportModalHeader controller={controller} />
        <ReportModalBody controller={controller} />
        <ReportModalActions controller={controller} />
      </div>
    </div>
  );
}

function ReportModalHeader({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-8 py-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-indigo-100 p-2.5">
          <FileText className="h-5 w-5 text-indigo-600" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-gray-900">
            {controller.editReport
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
        onClick={controller.close}
        className="rounded-xl p-2 transition-colors hover:bg-gray-100"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5 text-gray-500" />
      </button>
    </div>
  );
}

function ReportModalBody({ controller }: { controller: NewReportController }) {
  return (
    <div className="flex-1 space-y-6 overflow-y-auto px-8 py-6">
      <BasicDetailsFields controller={controller} />
      <QueryTypeSelector controller={controller} />
      <DatasetSelector controller={controller} />
      <ColumnsSelector controller={controller} />
      <FiltersSelector controller={controller} />
      <SortAndGroupFields controller={controller} />
      <RowLimitField controller={controller} />
    </div>
  );
}

function BasicDetailsFields({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();
  const { fieldIds, form, setField } = controller;

  return (
    <div className="space-y-4">
      <ReportFormField
        id={fieldIds.name}
        label={t("reports.report_name_required", "Report Name *")}
      >
        <input
          id={fieldIds.name}
          type="text"
          value={form.name}
          onChange={(event) => setField("name", event.target.value)}
          placeholder={t("reports.name_placeholder", "e.g. Monthly Student Grades")}
          className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </ReportFormField>
      <ReportFormField id={fieldIds.description} label={t("common.description", "Description")}>
        <input
          id={fieldIds.description}
          type="text"
          value={form.description}
          onChange={(event) => setField("description", event.target.value)}
          placeholder={t("reports.description_placeholder", "Optional description")}
          className="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </ReportFormField>
    </div>
  );
}

function QueryTypeSelector({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <div>
      <ReportSectionHeading icon={<BarChart2 className="h-4 w-4" />}>
        {t("reports.output_type", "Output Type")}
      </ReportSectionHeading>
      <div className="flex flex-wrap gap-2">
        {adminCustomReportQueryTypes.map((type) => (
          <ReportToggleButton
            key={type}
            active={controller.form.queryType === type}
            onClick={() => controller.setField("queryType", type)}
          >
            {controller.queryTypeLabel(type)}
          </ReportToggleButton>
        ))}
      </div>
    </div>
  );
}

function DatasetSelector({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <div>
      <ReportSectionHeading icon={<Database className="h-4 w-4" />}>
        {t("reports.dataset", "Dataset")}
      </ReportSectionHeading>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {adminCustomReportDatasetKeys.map((key) => (
          <ReportToggleButton
            key={key}
            active={controller.form.dataset === key}
            onClick={() => controller.changeDataset(key)}
          >
            {controller.datasetLabel(key)}
          </ReportToggleButton>
        ))}
      </div>
    </div>
  );
}

function ColumnsSelector({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <div>
      <ReportSectionHeading icon={<Layers className="h-4 w-4" />}>
        {t("reports.columns_required_label", "Columns *")}
        <span className="font-normal text-gray-400">
          {t("reports.columns_selected", {
            defaultValue: "({{count}} selected)",
            count: controller.form.selectedCols.length,
          })}
        </span>
      </ReportSectionHeading>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {controller.availableCols.map((column) => (
          <ReportToggleButton
            key={column.key}
            active={controller.form.selectedCols.includes(column.key)}
            align="start"
            onClick={() => controller.toggleColumn(column.key)}
          >
            {controller.columnLabel(column)}
          </ReportToggleButton>
        ))}
      </div>
    </div>
  );
}

function FiltersSelector({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  if (controller.availableFilters.length === 0) return null;

  return (
    <div>
      <ReportSectionHeading icon={<Filter className="h-4 w-4" />}>
        {t("reports.filters", "Filters")}
        <span className="font-normal text-gray-400">{t("common.optional", "(optional)")}</span>
      </ReportSectionHeading>
      <div className="space-y-2">
        {controller.availableFilters.map((filter) => (
          <ReportFilterRow key={filter.key} filter={filter} controller={controller} />
        ))}
      </div>
    </div>
  );
}

function ReportFilterRow({
  filter,
  controller,
}: {
  filter: ReportColumnOption;
  controller: NewReportController;
}) {
  const { t } = useTranslation();
  const label = controller.columnLabel(filter);

  return (
    <div className="flex items-center gap-3">
      <span className="w-28 shrink-0 text-sm text-gray-600">{label}</span>
      <input
        type="text"
        aria-label={label}
        placeholder={t("reports.filter_placeholder", {
          defaultValue: "Filter by {{label}}...",
          label,
        })}
        value={controller.form.filters[filter.key] ?? ""}
        onChange={(event) => controller.setFilterValue(filter.key, event.target.value)}
        className="flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function SortAndGroupFields({ controller }: { controller: NewReportController }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <GroupByField controller={controller} />
      <SortByField controller={controller} />
      <SortDirectionField controller={controller} />
    </div>
  );
}

function GroupByField({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <ReportFormField
      id={controller.fieldIds.groupBy}
      label={
        <IconLabel icon={<Layers className="h-4 w-4" />} text={t("reports.group_by", "Group By")} />
      }
    >
      <select
        id={controller.fieldIds.groupBy}
        value={controller.form.groupBy}
        onChange={(event) => controller.setField("groupBy", event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="">{t("reports.none", "None")}</option>
        {controller.availableGroups.map((group) => (
          <option key={group.key} value={group.key}>
            {controller.columnLabel(group)}
          </option>
        ))}
      </select>
    </ReportFormField>
  );
}

function SortByField({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <ReportFormField
      id={controller.fieldIds.sortBy}
      label={
        <IconLabel icon={<SortAsc className="h-4 w-4" />} text={t("reports.sort_by", "Sort By")} />
      }
    >
      <select
        id={controller.fieldIds.sortBy}
        value={controller.form.sortBy}
        onChange={(event) => controller.setField("sortBy", event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="">{t("reports.none", "None")}</option>
        {controller.form.selectedCols.map((columnKey) => (
          <SortColumnOption key={columnKey} columnKey={columnKey} controller={controller} />
        ))}
      </select>
    </ReportFormField>
  );
}

function SortColumnOption({
  columnKey,
  controller,
}: {
  columnKey: string;
  controller: NewReportController;
}) {
  const column = controller.availableCols.find((option) => option.key === columnKey);

  return <option value={columnKey}>{column ? controller.columnLabel(column) : columnKey}</option>;
}

function SortDirectionField({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <ReportFormField id={controller.fieldIds.sortDir} label={t("reports.direction", "Direction")}>
      <select
        id={controller.fieldIds.sortDir}
        value={controller.form.sortDir}
        onChange={(event) => {
          if (isSortDirection(event.target.value)) {
            controller.setField("sortDir", event.target.value);
          }
        }}
        className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {adminCustomReportSortDirections.map((direction) => (
          <option key={direction} value={direction}>
            {controller.directionLabel(direction)}
          </option>
        ))}
      </select>
    </ReportFormField>
  );
}

function RowLimitField({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <div>
      <ReportFormField id={controller.fieldIds.limit} label={t("reports.row_limit", "Row Limit")}>
        <input
          id={controller.fieldIds.limit}
          type="number"
          min={1}
          max={adminCustomReportMaxLimit}
          step={1}
          value={controller.form.limit}
          onChange={(event) => controller.setField("limit", event.target.value)}
          className="w-32 rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </ReportFormField>
      <span className="ms-2 text-xs text-gray-400">
        {t("reports.max_limit", {
          defaultValue: "(max {{max}})",
          max: adminCustomReportMaxLimit,
        })}
      </span>
    </div>
  );
}

function ReportFormField({
  id,
  label,
  children,
}: {
  id: string;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function ReportSectionHeading({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-700">
      {icon}
      {children}
    </div>
  );
}

function IconLabel({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      {icon}
      {text}
    </span>
  );
}

function ReportToggleButton({
  active,
  align = "center",
  onClick,
  children,
}: {
  active: boolean;
  align?: "center" | "start";
  onClick: () => void;
  children: ReactNode;
}) {
  const alignment = align === "start" ? "text-start" : "text-center";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border px-3 py-2 text-sm transition-colors ${alignment} ${
        active
          ? "border-indigo-300 bg-indigo-50 font-medium text-indigo-700"
          : "border-gray-200 bg-white text-gray-600 hover:border-indigo-200"
      }`}
    >
      {children}
    </button>
  );
}

function ReportModalActions({ controller }: { controller: NewReportController }) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 justify-end gap-3 border-t border-gray-100 px-8 py-5">
      <button
        type="button"
        onClick={controller.close}
        className="rounded-xl bg-gray-100 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={controller.submit}
        disabled={
          controller.isSaving ||
          controller.form.selectedCols.length === 0 ||
          !controller.form.name.trim()
        }
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {controller.isSaving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
        {controller.editReport
          ? t("common.save_changes", "Save Changes")
          : t("reports.create_report", "Create Report")}
      </button>
    </div>
  );
}

function toggleReportColumn(key: string, setForm: Dispatch<SetStateAction<ReportFormState>>) {
  setForm((current) => {
    const selectedCols = current.selectedCols.includes(key)
      ? current.selectedCols.filter((column) => column !== key)
      : [...current.selectedCols, key];

    return {
      ...current,
      selectedCols,
      sortBy: current.sortBy === key && !selectedCols.includes(key) ? "" : current.sortBy,
    };
  });
}

function updateFilterValue(
  key: string,
  value: string,
  setForm: Dispatch<SetStateAction<ReportFormState>>,
) {
  setForm((current) => {
    const filters = { ...current.filters };
    if (value) {
      filters[key] = value;
    } else {
      delete filters[key];
    }
    return { ...current, filters };
  });
}

function changeReportDataset(
  dataset: AdminCustomReportDataset,
  setForm: Dispatch<SetStateAction<ReportFormState>>,
) {
  setForm((current) => ({
    ...current,
    dataset,
    selectedCols: [],
    filters: {},
    groupBy: "",
    sortBy: "",
  }));
}

function buildReportPayload(
  form: ReportFormState,
  t: ReturnType<typeof useTranslation>["t"],
): ReportPayloadResult {
  const {
    name,
    description,
    queryType,
    dataset,
    selectedCols,
    filters,
    groupBy,
    sortBy,
    sortDir,
    limit,
  } = form;
  const trimmedName = name.trim();
  const parsedLimit = Number(limit);

  if (!trimmedName)
    return { status: "error", message: t("reports.name_required", "Report name is required") };
  if (selectedCols.length === 0)
    return {
      status: "error",
      message: t("reports.columns_required", "Select at least one column"),
    };
  if (!isValidLimit(parsedLimit)) {
    return {
      status: "error",
      message: t("reports.limit_invalid", {
        defaultValue: "Row limit must be between 1 and {{max}}",
        max: adminCustomReportMaxLimit,
      }),
    };
  }

  return {
    status: "success",
    payload: {
      name: trimmedName,
      description: description.trim() || undefined,
      query_type: queryType,
      config_json: {
        dataset,
        columns: selectedCols,
        filters: Object.keys(filters).length ? filters : undefined,
        group_by: groupBy || undefined,
        sort_by: sortBy || undefined,
        sort_dir: sortDir,
        limit: parsedLimit,
      },
    },
  };
}

function isValidLimit(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= adminCustomReportMaxLimit;
}

async function submitReportForm(options: SubmitReportOptions) {
  const result = buildReportPayload(options.form, options.t);
  if (result.status === "error") {
    toast.error(result.message);
    return;
  }

  try {
    await saveReportPayload(options, result.payload);
    options.onClose();
  } catch (error) {
    toast.error(getErrorMessage(error, options.t("reports.save_failed", "Failed to save report")));
  }
}

interface SubmitReportOptions {
  form: ReportFormState;
  editReport?: CustomReport | null;
  create: ReturnType<typeof useCreateCustomReport>;
  update: ReturnType<typeof useUpdateCustomReport>;
  onClose: () => void;
  t: ReturnType<typeof useTranslation>["t"];
}

async function saveReportPayload(options: SubmitReportOptions, payload: CreateReportPayload) {
  if (options.editReport) {
    await options.update.mutateAsync({ id: options.editReport.id, ...payload });
    toast.success(options.t("reports.updated", "Report updated"));
    return;
  }

  await options.create.mutateAsync(payload);
  toast.success(options.t("reports.created", "Report created"));
}
