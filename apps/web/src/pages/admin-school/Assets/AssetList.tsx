import { isAxiosError } from "axios";
import {
  Eye,
  Loader2,
  type LucideIcon,
  Package,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  UserCheck,
  UserX,
  Wrench,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminAssetCategories,
  adminAssetConditions,
  adminAssetStatuses,
} from "../../../../shared/admin-assets";
import type { AdminSchoolUser } from "../../../../shared/admin-users";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type Asset,
  type AssetCategory,
  type AssetCondition,
  type AssetStats,
  type AssetStatus,
  type CreateAssetPayload,
  useAssetStats,
  useAssets,
  useAssignAsset,
  useCreateAsset,
  useDeleteAsset,
  useUnassignAsset,
  useUpdateAsset,
} from "../../../hooks/admin-school/useAssets";
import { useUsers } from "../../../hooks/admin-school/useUsers";

const STATUS_COLORS: Record<AssetStatus, string> = {
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  assigned: "bg-blue-50 text-blue-700 border-blue-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  retired: "bg-gray-100 text-gray-500 border-gray-200",
  lost: "bg-rose-50 text-rose-700 border-rose-200",
};

const CONDITION_COLORS: Record<AssetCondition, string> = {
  new: "bg-emerald-50 text-emerald-700",
  good: "bg-blue-50 text-blue-700",
  fair: "bg-amber-50 text-amber-700",
  poor: "bg-rose-50 text-rose-700",
  damaged: "bg-red-50 text-red-700",
  retired: "bg-gray-100 text-gray-600",
};

const TABS: Array<{
  key: AssetStatus | "all";
  labelKey: string;
  fallback: string;
  icon: LucideIcon;
}> = [
  { key: "all", labelKey: "common.all", fallback: "All", icon: Package },
  {
    key: "available",
    labelKey: "assets.statuses.available",
    fallback: "Available",
    icon: Tag,
  },
  {
    key: "assigned",
    labelKey: "assets.statuses.assigned",
    fallback: "Assigned",
    icon: UserCheck,
  },
  {
    key: "maintenance",
    labelKey: "assets.statuses.maintenance",
    fallback: "Maintenance",
    icon: Wrench,
  },
  {
    key: "retired",
    labelKey: "assets.statuses.retired",
    fallback: "Retired",
    icon: Package,
  },
  {
    key: "lost",
    labelKey: "assets.statuses.lost",
    fallback: "Lost",
    icon: UserX,
  },
];

interface AssetFormState {
  name: string;
  asset_tag: string;
  category: AssetCategory | "";
  brand: string;
  model: string;
  serial_number: string;
  purchase_date: string;
  purchase_cost: string;
  warranty_expiry: string;
  condition: AssetCondition;
  location: string;
  status: AssetStatus;
  notes: string;
}

interface AssetQueryState {
  assets: Asset[];
  assignableUsers: AdminSchoolUser[];
  stats?: AssetStats;
  isLoading: boolean;
  hasError: boolean;
  usersLoading: boolean;
  usersError: boolean;
  retry: () => Promise<void>;
}

interface AssetFormController {
  isOpen: boolean;
  editId: string | null;
  form: AssetFormState;
  closeForm: () => void;
  openCreate: () => void;
  openEdit: (asset: Asset) => void;
  updateFormField: <Field extends keyof AssetFormState>(
    field: Field,
    value: AssetFormState[Field],
  ) => void;
}

interface AssignController {
  assignModal: string | null;
  assignToUserId: string;
  assignLocation: string;
  closeAssign: () => void;
  openAssign: (asset: Asset) => void;
  setAssignToUserId: (value: string) => void;
  setAssignLocation: (value: string) => void;
}

interface AssetMutationState {
  createAsset: ReturnType<typeof useCreateAsset>;
  updateAsset: ReturnType<typeof useUpdateAsset>;
  deleteAsset: ReturnType<typeof useDeleteAsset>;
  assignAsset: ReturnType<typeof useAssignAsset>;
  unassignAsset: ReturnType<typeof useUnassignAsset>;
  submitForm: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  assignRecord: () => Promise<void>;
  deleteRecord: () => Promise<void>;
  unassignRecord: (id: string) => Promise<void>;
}

type Translate = ReturnType<typeof useTranslation>["t"];

interface SaveAssetEventOptions {
  event: FormEvent<HTMLFormElement>;
  t: Translate;
  formController: AssetFormController;
  createAsset: ReturnType<typeof useCreateAsset>;
  updateAsset: ReturnType<typeof useUpdateAsset>;
}

interface DeleteAssetRecordOptions {
  t: Translate;
  deleteTarget: string | null;
  activeDetailId: string | null;
  deleteAsset: ReturnType<typeof useDeleteAsset>;
  closeDelete: () => void;
  closeDetail: () => void;
}

function createEmptyAssetForm(): AssetFormState {
  return {
    name: "",
    asset_tag: "",
    category: "",
    brand: "",
    model: "",
    serial_number: "",
    purchase_date: "",
    purchase_cost: "",
    warranty_expiry: "",
    condition: "good",
    location: "",
    status: "available",
    notes: "",
  };
}

function nullableText(value: string) {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : "";
}

function formFromAsset(asset: Asset): AssetFormState {
  return {
    name: asset.name,
    asset_tag: asset.asset_tag ?? "",
    category: asset.category,
    brand: asset.brand ?? "",
    model: asset.model ?? "",
    serial_number: asset.serial_number ?? "",
    purchase_date: asset.purchase_date ?? "",
    purchase_cost: asset.purchase_cost === null ? "" : String(asset.purchase_cost),
    warranty_expiry: asset.warranty_expiry ?? "",
    condition: asset.condition,
    location: asset.location ?? "",
    status: asset.status,
    notes: asset.notes ?? "",
  };
}

function buildAssetPayload(form: AssetFormState, includeEmpty: boolean) {
  if (!form.category) {
    return null;
  }

  const payload: CreateAssetPayload = {
    name: form.name.trim(),
    category: form.category,
    condition: form.condition,
    status: form.status,
  };
  const textFields = [
    ["asset_tag", form.asset_tag],
    ["brand", form.brand],
    ["model", form.model],
    ["serial_number", form.serial_number],
    ["purchase_date", form.purchase_date],
    ["warranty_expiry", form.warranty_expiry],
    ["location", form.location],
    ["notes", form.notes],
  ] as const;

  for (const [field, value] of textFields) {
    const normalized = nullableText(value);
    if (includeEmpty || normalized) {
      payload[field] = normalized;
    }
  }
  if (form.purchase_cost.trim()) {
    payload.purchase_cost = Number(form.purchase_cost);
  }
  return payload;
}

function errorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    const message = error.response?.data?.message;
    return typeof message === "string" ? message : fallback;
  }
  return fallback;
}

function resolveActionError<Caught>(error: Caught, fallback: string) {
  return error instanceof Error ? errorMessage(error, fallback) : fallback;
}

function useAssetQueries(activeTab: AssetStatus | "all", search: string): AssetQueryState {
  const assetFilters = useMemo(
    () => ({
      ...(activeTab === "all" ? {} : { status: activeTab }),
      ...(search.trim() ? { search: search.trim() } : {}),
    }),
    [activeTab, search],
  );
  const assetsQuery = useAssets(assetFilters);
  const statsQuery = useAssetStats();
  const usersQuery = useUsers({ limit: 100, sortBy: "name", sortDir: "asc" });
  const retry = async () => {
    await Promise.all([assetsQuery.refetch(), statsQuery.refetch(), usersQuery.refetch()]);
  };

  return {
    assets: assetsQuery.data ?? [],
    assignableUsers: usersQuery.data?.data ?? [],
    stats: statsQuery.data,
    isLoading: assetsQuery.isLoading,
    hasError: assetsQuery.isError || statsQuery.isError,
    usersLoading: usersQuery.isLoading,
    usersError: usersQuery.isError,
    retry,
  };
}

function useAssetFormController(): AssetFormController {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<AssetFormState>(createEmptyAssetForm);
  const [editId, setEditId] = useState<string | null>(null);
  const closeForm = () => {
    setIsOpen(false);
    setForm(createEmptyAssetForm());
    setEditId(null);
  };
  const openCreate = () => {
    setForm(createEmptyAssetForm());
    setEditId(null);
    setIsOpen(true);
  };
  const openEdit = (asset: Asset) => {
    setEditId(asset.id);
    setForm(formFromAsset(asset));
    setIsOpen(true);
  };
  const updateFormField = <Field extends keyof AssetFormState>(
    field: Field,
    value: AssetFormState[Field],
  ) => setForm((current) => ({ ...current, [field]: value }));

  return { isOpen, editId, form, closeForm, openCreate, openEdit, updateFormField };
}

function useAssignController(): AssignController {
  const [assignModal, setAssignModal] = useState<string | null>(null);
  const [assignToUserId, setAssignToUserId] = useState("");
  const [assignLocation, setAssignLocation] = useState("");
  const closeAssign = () => {
    setAssignModal(null);
    setAssignToUserId("");
    setAssignLocation("");
  };
  const openAssign = (asset: Asset) => {
    setAssignModal(asset.id);
    setAssignToUserId("");
    setAssignLocation(asset.location ?? "");
  };

  return {
    assignModal,
    assignToUserId,
    assignLocation,
    closeAssign,
    openAssign,
    setAssignToUserId,
    setAssignLocation,
  };
}

function useAssetMutations({
  t,
  formController,
  assignController,
  assignableUsers,
  deleteTarget,
  activeDetailId,
  closeDelete,
  closeDetail,
}: {
  t: Translate;
  formController: AssetFormController;
  assignController: AssignController;
  assignableUsers: AdminSchoolUser[];
  deleteTarget: string | null;
  activeDetailId: string | null;
  closeDelete: () => void;
  closeDetail: () => void;
}): AssetMutationState {
  const createAsset = useCreateAsset();
  const updateAsset = useUpdateAsset();
  const deleteAsset = useDeleteAsset();
  const assignAsset = useAssignAsset();
  const unassignAsset = useUnassignAsset();

  return {
    createAsset,
    updateAsset,
    deleteAsset,
    assignAsset,
    unassignAsset,
    submitForm: (event) =>
      saveAssetEvent({
        event,
        t,
        formController,
        createAsset,
        updateAsset,
      }),
    assignRecord: () => assignAssetRecord(t, assignController, assignableUsers, assignAsset),
    deleteRecord: () =>
      deleteAssetRecord({
        t,
        deleteTarget,
        activeDetailId,
        deleteAsset,
        closeDelete,
        closeDetail,
      }),
    unassignRecord: (id) => unassignAssetRecord(t, id, unassignAsset),
  };
}

async function saveAssetEvent({
  event,
  t,
  formController,
  createAsset,
  updateAsset,
}: SaveAssetEventOptions) {
  event.preventDefault();
  await saveAssetRecord(t, formController, createAsset.mutateAsync, updateAsset.mutateAsync);
}

async function saveAssetRecord(
  t: Translate,
  formController: AssetFormController,
  createRecord: ReturnType<typeof useCreateAsset>["mutateAsync"],
  updateRecord: ReturnType<typeof useUpdateAsset>["mutateAsync"],
) {
  if (!formController.form.name.trim()) {
    toast.error(t("assets.name_required", "Asset name is required"));
    return;
  }
  const payload = buildAssetPayload(formController.form, Boolean(formController.editId));
  if (!payload) {
    toast.error(t("assets.category_required", "Asset category is required"));
    return;
  }
  try {
    if (formController.editId) {
      await updateRecord({ id: formController.editId, ...payload });
      toast.success(t("assets.updated", "Asset updated"));
    } else {
      await createRecord(payload);
      toast.success(t("assets.created", "Asset created"));
    }
    formController.closeForm();
  } catch (error) {
    toast.error(resolveActionError(error, t("assets.save_failed", "Failed to save asset")));
  }
}

async function assignAssetRecord(
  t: Translate,
  assignController: AssignController,
  assignableUsers: AdminSchoolUser[],
  assignAsset: ReturnType<typeof useAssignAsset>,
) {
  if (!(assignController.assignModal && assignController.assignToUserId)) {
    return;
  }
  const user = assignableUsers.find(
    (candidate) => candidate.id === assignController.assignToUserId,
  );
  if (!user) {
    toast.error(t("assets.assignee_required", "Select a school user"));
    return;
  }
  try {
    await assignAsset.mutateAsync({
      id: assignController.assignModal,
      assigned_to: user.id,
      assigned_to_name: user.name || user.email,
      ...(assignController.assignLocation.trim()
        ? { location: assignController.assignLocation.trim() }
        : {}),
    });
    toast.success(t("assets.assigned", "Asset assigned"));
    assignController.closeAssign();
  } catch (error) {
    toast.error(resolveActionError(error, t("assets.assign_failed", "Failed to assign asset")));
  }
}

async function deleteAssetRecord({
  t,
  deleteTarget,
  activeDetailId,
  deleteAsset,
  closeDelete,
  closeDetail,
}: DeleteAssetRecordOptions) {
  if (!deleteTarget) {
    return;
  }
  try {
    await deleteAsset.mutateAsync(deleteTarget);
    toast.success(t("assets.deleted", "Asset deleted"));
    closeDelete();
    if (activeDetailId === deleteTarget) {
      closeDetail();
    }
  } catch (error) {
    toast.error(resolveActionError(error, t("assets.delete_failed", "Failed to delete asset")));
  }
}

async function unassignAssetRecord(
  t: Translate,
  id: string,
  unassignAsset: ReturnType<typeof useUnassignAsset>,
) {
  try {
    await unassignAsset.mutateAsync(id);
    toast.success(t("assets.unassigned", "Asset unassigned"));
  } catch (error) {
    toast.error(resolveActionError(error, t("assets.unassign_failed", "Failed to unassign asset")));
  }
}

function useAssetSummaryItems(
  t: Translate,
  stats: AssetStats | undefined,
  assets: Asset[],
): SummaryChipItem[] {
  return [
    {
      key: "assets",
      label: t("assets.total_assets", "Total Assets"),
      value: stats?.total ?? assets.length,
      icon: Package,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "assigned",
      label: t("assets.statuses.assigned", "Assigned"),
      value: stats?.assigned ?? 0,
      icon: UserCheck,
      iconClassName: "text-sky-600",
      iconContainerClassName: "bg-sky-50",
      surfaceClassName: "ring-sky-100",
    },
    {
      key: "value",
      label: t("assets.total_value", "Total Value"),
      value: `$${(stats?.total_value ?? 0).toLocaleString()}`,
      icon: Tag,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "categories",
      label: t("assets.categories_count", "Categories"),
      value: stats?.by_category?.length ?? 0,
      icon: Wrench,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];
}

function useAssetListController() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AssetStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [detailItem, setDetailItem] = useState<Asset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const queries = useAssetQueries(activeTab, search);
  const formController = useAssetFormController();
  const assignController = useAssignController();
  const summaryItems = useAssetSummaryItems(t, queries.stats, queries.assets);
  const mutations = useAssetMutations({
    t,
    formController,
    assignController,
    assignableUsers: queries.assignableUsers,
    deleteTarget,
    activeDetailId: detailItem?.id ?? null,
    closeDelete: () => setDeleteTarget(null),
    closeDetail: () => setDetailItem(null),
  });

  return {
    t,
    activeTab,
    setActiveTab,
    search,
    setSearch,
    detailItem,
    setDetailItem,
    deleteTarget,
    setDeleteTarget,
    queries,
    formController,
    assignController,
    summaryItems,
    mutations,
  };
}

type AssetListController = ReturnType<typeof useAssetListController>;

export default function AssetList() {
  const model = useAssetListController();

  if (model.queries.isLoading) {
    return <AssetLoading label={model.t("common.loading", "Loading")} />;
  }

  if (model.queries.hasError) {
    return <ErrorState onRetry={model.queries.retry} />;
  }

  return <AssetWorkspace model={model} />;
}

function AssetLoading({ label }: { label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" aria-label={label} />
    </div>
  );
}

function AssetWorkspace({ model }: { model: AssetListController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <AssetSummaryTabs model={model} />
      <AssetContentCard model={model} />
      <AssetDetailDrawer
        item={model.detailItem}
        t={model.t}
        onClose={() => model.setDetailItem(null)}
      />
      <AssetFormModal model={model} />
      <AssignAssetModal model={model} />
      <DeleteAssetConfirm model={model} />
    </motion.div>
  );
}

function AssetSummaryTabs({ model }: { model: AssetListController }) {
  return (
    <SummaryChipStrip
      items={model.summaryItems}
      leading={TABS.map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => model.setActiveTab(tab.key)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              model.activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {model.t(tab.labelKey, tab.fallback)}
          </button>
        );
      })}
    />
  );
}

function AssetContentCard({ model }: { model: AssetListController }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
      <AssetContentHeader t={model.t} onCreate={model.formController.openCreate} />
      <AssetSearch t={model.t} search={model.search} setSearch={model.setSearch} />
      <AssetTable model={model} />
    </div>
  );
}

function AssetContentHeader({ t, onCreate }: { t: Translate; onCreate: () => void }) {
  return (
    <div className="mb-4 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <h2 className="text-xl font-bold text-gray-900">{t("assets.title", "Assets")}</h2>
      <button
        type="button"
        onClick={onCreate}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {t("assets.add_asset", "Add Asset")}
      </button>
    </div>
  );
}

function AssetSearch({
  t,
  search,
  setSearch,
}: {
  t: Translate;
  search: string;
  setSearch: (value: string) => void;
}) {
  return (
    <div className="relative mb-4 shrink-0">
      <label htmlFor="asset-search" className="sr-only">
        {t("assets.search", "Search assets")}
      </label>
      <Search
        className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
        aria-hidden="true"
      />
      <input
        id="asset-search"
        type="text"
        placeholder={t("assets.search_placeholder", "Search by name, tag, category...")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AssetTable({ model }: { model: AssetListController }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <AssetTableHead t={model.t} />
        <tbody className="divide-y divide-gray-100">
          {model.queries.assets.length > 0 ? (
            model.queries.assets.map((asset) => (
              <AssetRow key={asset.id} asset={asset} model={model} />
            ))
          ) : (
            <AssetEmptyRow t={model.t} />
          )}
        </tbody>
      </table>
    </div>
  );
}

function AssetTableHead({ t }: { t: Translate }) {
  const headers = [
    { key: "asset", label: t("assets.asset", "Asset"), className: "" },
    { key: "category", label: t("assets.category", "Category"), className: "hidden md:table-cell" },
    { key: "status", label: t("assets.status", "Status"), className: "" },
    {
      key: "condition",
      label: t("assets.condition", "Condition"),
      className: "hidden lg:table-cell",
    },
    {
      key: "assigned",
      label: t("assets.assigned_to", "Assigned To"),
      className: "hidden lg:table-cell",
    },
    { key: "actions", label: t("common.actions", "Actions"), className: "" },
  ];

  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        {headers.map((header) => (
          <th
            key={header.key}
            className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${header.className}`}
          >
            {header.label}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function AssetRow({ asset, model }: { asset: Asset; model: AssetListController }) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        <AssetIdentity asset={asset} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
        {model.t(`assets.categories.${asset.category}`, asset.category)}
      </td>
      <td className="px-4 py-3">
        <AssetStatusBadge status={asset.status} t={model.t} />
      </td>
      <td className="hidden px-4 py-3 lg:table-cell">
        <AssetConditionBadge condition={asset.condition} t={model.t} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 lg:table-cell">
        {asset.assigned_to_name || model.t("common.empty_dash", "-")}
      </td>
      <td className="px-4 py-3">
        <AssetRowActions asset={asset} model={model} />
      </td>
    </tr>
  );
}

function AssetIdentity({ asset }: { asset: Asset }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
        <Package className="h-4 w-4" aria-hidden="true" />
      </div>
      <div>
        <div className="text-sm font-medium text-gray-900">{asset.name}</div>
        {asset.asset_tag ? <div className="text-xs text-gray-400">{asset.asset_tag}</div> : null}
      </div>
    </div>
  );
}

function AssetStatusBadge({ status, t }: { status: AssetStatus; t: Translate }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
    >
      {t(`assets.statuses.${status}`, status)}
    </span>
  );
}

function AssetConditionBadge({ condition, t }: { condition: AssetCondition; t: Translate }) {
  return (
    <span
      className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${CONDITION_COLORS[condition]}`}
    >
      {t(`assets.conditions.${condition}`, condition)}
    </span>
  );
}

function AssetRowActions({ asset, model }: { asset: Asset; model: AssetListController }) {
  return (
    <div className="flex gap-1">
      <IconAction label={model.t("common.view", "View")} onClick={() => model.setDetailItem(asset)}>
        <Eye className="h-4 w-4 text-gray-500" aria-hidden="true" />
      </IconAction>
      <AssetAssignmentAction asset={asset} model={model} />
      <IconAction
        label={model.t("common.edit", "Edit")}
        onClick={() => model.formController.openEdit(asset)}
      >
        <Pencil className="h-4 w-4 text-indigo-600" aria-hidden="true" />
      </IconAction>
      <IconAction
        label={model.t("common.delete", "Delete")}
        onClick={() => model.setDeleteTarget(asset.id)}
        danger
      >
        <Trash2 className="h-4 w-4 text-red-400" aria-hidden="true" />
      </IconAction>
    </div>
  );
}

function AssetAssignmentAction({ asset, model }: { asset: Asset; model: AssetListController }) {
  if (asset.status === "assigned") {
    return (
      <IconAction
        label={model.t("assets.unassign", "Unassign")}
        onClick={() => model.mutations.unassignRecord(asset.id)}
        disabled={model.mutations.unassignAsset.isPending}
        warning
      >
        <UserX className="h-4 w-4 text-amber-500" aria-hidden="true" />
      </IconAction>
    );
  }

  return (
    <IconAction
      label={model.t("assets.assign", "Assign")}
      onClick={() => model.assignController.openAssign(asset)}
      info
    >
      <UserCheck className="h-4 w-4 text-blue-500" aria-hidden="true" />
    </IconAction>
  );
}

function IconAction({
  label,
  onClick,
  disabled,
  danger,
  warning,
  info,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  warning?: boolean;
  info?: boolean;
  children: ReactNode;
}) {
  const tone = danger
    ? "hover:bg-red-50"
    : warning
      ? "hover:bg-amber-50"
      : info
        ? "hover:bg-blue-50"
        : "hover:bg-gray-100";

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg p-1.5 disabled:opacity-50 ${tone}`}
      aria-label={label}
    >
      {children}
    </button>
  );
}

function AssetEmptyRow({ t }: { t: Translate }) {
  return (
    <tr>
      <td colSpan={6} className="py-12 text-center text-gray-400">
        {t("assets.no_assets_found", "No assets found")}
      </td>
    </tr>
  );
}

function AssetDetailDrawer({
  item,
  t,
  onClose,
}: {
  item: Asset | null;
  t: Translate;
  onClose: () => void;
}) {
  if (!item) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/30"
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-detail-title"
        initial={{ x: 32, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <AssetDetailHeader item={item} t={t} onClose={onClose} />
        <AssetDetailBody item={item} t={t} />
      </motion.aside>
    </div>
  );
}

function AssetDetailHeader({
  item,
  t,
  onClose,
}: {
  item: Asset;
  t: Translate;
  onClose: () => void;
}) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="asset-detail-title" className="text-lg font-bold">
          {t("assets.asset_details", "Asset Details")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={t("common.close", "Close")}
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="text-xl font-bold">{item.name}</div>
      {item.asset_tag ? <div className="mt-1 text-sm text-white/80">{item.asset_tag}</div> : null}
    </div>
  );
}

function AssetDetailBody({ item, t }: { item: Asset; t: Translate }) {
  const facts = buildAssetFacts(item, t);

  return (
    <div className="space-y-4 p-6">
      <div className="grid grid-cols-2 gap-4 text-sm">
        {facts.map((fact) => (
          <AssetFact key={fact.label} fact={fact} />
        ))}
      </div>
      {item.notes ? <AssetNotes notes={item.notes} t={t} /> : null}
    </div>
  );
}

interface AssetFactItem {
  label: string;
  value: ReactNode;
}

function buildAssetFacts(item: Asset, t: Translate): AssetFactItem[] {
  return [
    {
      label: t("assets.category", "Category"),
      value: t(`assets.categories.${item.category}`, item.category),
    },
    { label: t("assets.brand", "Brand"), value: item.brand },
    { label: t("assets.model", "Model"), value: item.model },
    { label: t("assets.serial_number_short", "Serial #"), value: item.serial_number },
    {
      label: t("assets.status", "Status"),
      value: t(`assets.statuses.${item.status}`, item.status),
    },
    {
      label: t("assets.condition", "Condition"),
      value: t(`assets.conditions.${item.condition}`, item.condition),
    },
    { label: t("assets.location", "Location"), value: item.location },
    { label: t("assets.assigned_to", "Assigned To"), value: item.assigned_to_name },
    {
      label: t("assets.purchase_date", "Purchase Date"),
      value: item.purchase_date ? new Date(item.purchase_date).toLocaleDateString() : null,
    },
    {
      label: t("assets.purchase_cost", "Purchase Cost"),
      value: item.purchase_cost !== null ? `$${item.purchase_cost.toLocaleString()}` : null,
    },
    {
      label: t("assets.warranty_expiry", "Warranty Expiry"),
      value: item.warranty_expiry ? new Date(item.warranty_expiry).toLocaleDateString() : null,
    },
  ].filter((fact) => Boolean(fact.value));
}

function AssetFact({ fact }: { fact: AssetFactItem }) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{fact.label}</p>
      <p className="font-medium text-gray-900">{fact.value}</p>
    </div>
  );
}

function AssetNotes({ notes, t }: { notes: string; t: Translate }) {
  return (
    <div>
      <p className="mb-1 block text-xs uppercase text-gray-400">{t("assets.notes", "Notes")}</p>
      <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-600">{notes}</p>
    </div>
  );
}

function AssetFormModal({ model }: { model: AssetListController }) {
  if (!model.formController.isOpen) {
    return null;
  }

  const isSaving = model.mutations.createAsset.isPending || model.mutations.updateAsset.isPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={model.mutations.submitForm}
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
      >
        <AssetFormHeader model={model} />
        <AssetFormBody model={model} />
        <AssetFormActions model={model} isSaving={isSaving} />
      </form>
    </div>
  );
}

function AssetFormHeader({ model }: { model: AssetListController }) {
  return (
    <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b bg-white p-5">
      <h3 className="text-lg font-bold">
        {model.formController.editId
          ? model.t("assets.edit_asset", "Edit Asset")
          : model.t("assets.add_asset", "Add Asset")}
      </h3>
      <button
        type="button"
        onClick={model.formController.closeForm}
        className="rounded-lg p-1 hover:bg-gray-100"
        aria-label={model.t("common.close", "Close")}
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function AssetFormBody({ model }: { model: AssetListController }) {
  return (
    <div className="space-y-4 p-5">
      <AssetIdentityFields formController={model.formController} t={model.t} />
      <AssetMakeFields formController={model.formController} t={model.t} />
      <AssetPurchaseFields formController={model.formController} t={model.t} />
      <AssetStatusFields formController={model.formController} t={model.t} />
    </div>
  );
}

function AssetIdentityFields({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <>
      <TextInputField
        id="asset-name"
        label={`${t("assets.name", "Name")} *`}
        value={formController.form.name}
        required
        onChange={(value) => formController.updateFormField("name", value)}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id="asset-tag"
          label={t("assets.asset_tag", "Asset Tag")}
          value={formController.form.asset_tag}
          onChange={(value) => formController.updateFormField("asset_tag", value)}
        />
        <AssetCategoryField formController={formController} t={t} />
      </div>
    </>
  );
}

function AssetMakeFields({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id="asset-brand"
          label={t("assets.brand", "Brand")}
          value={formController.form.brand}
          onChange={(value) => formController.updateFormField("brand", value)}
        />
        <TextInputField
          id="asset-model"
          label={t("assets.model", "Model")}
          value={formController.form.model}
          onChange={(value) => formController.updateFormField("model", value)}
        />
      </div>
      <TextInputField
        id="asset-serial-number"
        label={t("assets.serial_number", "Serial Number")}
        value={formController.form.serial_number}
        onChange={(value) => formController.updateFormField("serial_number", value)}
      />
    </>
  );
}

function AssetPurchaseFields({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id="asset-purchase-date"
          label={t("assets.purchase_date", "Purchase Date")}
          type="date"
          value={formController.form.purchase_date}
          onChange={(value) => formController.updateFormField("purchase_date", value)}
        />
        <TextInputField
          id="asset-purchase-cost"
          label={`${t("assets.cost", "Cost")} ($)`}
          type="number"
          min={0}
          step="0.01"
          value={formController.form.purchase_cost}
          onChange={(value) => formController.updateFormField("purchase_cost", value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id="asset-warranty-expiry"
          label={t("assets.warranty_expiry", "Warranty Expiry")}
          type="date"
          value={formController.form.warranty_expiry}
          onChange={(value) => formController.updateFormField("warranty_expiry", value)}
        />
        <AssetConditionField formController={formController} t={t} />
      </div>
    </>
  );
}

function AssetStatusFields({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <>
      <TextInputField
        id="asset-location"
        label={t("assets.location", "Location")}
        value={formController.form.location}
        placeholder={t("assets.location_placeholder", "e.g. Room 101, Building A")}
        onChange={(value) => formController.updateFormField("location", value)}
      />
      <AssetStatusField formController={formController} t={t} />
      <TextAreaField
        id="asset-notes"
        label={t("assets.notes", "Notes")}
        value={formController.form.notes}
        onChange={(value) => formController.updateFormField("notes", value)}
      />
    </>
  );
}

function TextInputField({
  id,
  label,
  value,
  type = "text",
  required = false,
  min,
  step,
  placeholder,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  type?: "date" | "number" | "text";
  required?: boolean;
  min?: number;
  step?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        min={min}
        step={step}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AssetCategoryField({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="asset-category" className="mb-1 block text-xs font-medium text-gray-600">
        {t("assets.category", "Category")} *
      </label>
      <select
        id="asset-category"
        required
        value={formController.form.category}
        onChange={(event) => {
          const nextCategory =
            adminAssetCategories.find((category) => category === event.target.value) ?? "";
          formController.updateFormField("category", nextCategory);
        }}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="">{t("assets.select_category", "Select category")}</option>
        {adminAssetCategories.map((category) => (
          <option key={category} value={category}>
            {t(`assets.categories.${category}`, category)}
          </option>
        ))}
      </select>
    </div>
  );
}

function AssetConditionField({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="asset-condition" className="mb-1 block text-xs font-medium text-gray-600">
        {t("assets.condition", "Condition")}
      </label>
      <select
        id="asset-condition"
        value={formController.form.condition}
        onChange={(event) => {
          const nextCondition =
            adminAssetConditions.find((condition) => condition === event.target.value) ?? "good";
          formController.updateFormField("condition", nextCondition);
        }}
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        {adminAssetConditions.map((condition) => (
          <option key={condition} value={condition}>
            {t(`assets.conditions.${condition}`, condition)}
          </option>
        ))}
      </select>
    </div>
  );
}

function AssetStatusField({
  formController,
  t,
}: {
  formController: AssetFormController;
  t: Translate;
}) {
  return (
    <div>
      <label htmlFor="asset-status" className="mb-1 block text-xs font-medium text-gray-600">
        {t("assets.status", "Status")}
      </label>
      <select
        id="asset-status"
        value={formController.form.status}
        onChange={(event) => {
          const nextStatus =
            adminAssetStatuses.find((status) => status === event.target.value) ?? "available";
          formController.updateFormField("status", nextStatus);
        }}
        className="w-full cursor-pointer rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        {adminAssetStatuses.map((status) => (
          <option key={status} value={status}>
            {t(`assets.statuses.${status}`, status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function TextAreaField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function AssetFormActions({ model, isSaving }: { model: AssetListController; isSaving: boolean }) {
  return (
    <div className="sticky bottom-0 flex justify-end gap-3 rounded-b-2xl border-t bg-white p-5">
      <button
        type="button"
        onClick={model.formController.closeForm}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isSaving}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
      >
        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {model.formController.editId
          ? model.t("common.update", "Update")
          : model.t("common.create", "Create")}
      </button>
    </div>
  );
}

function AssignAssetModal({ model }: { model: AssetListController }) {
  if (!model.assignController.assignModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="asset-assign-title"
        className="w-full max-w-sm rounded-2xl bg-white shadow-xl"
      >
        <AssignAssetHeader model={model} />
        <AssignAssetFields model={model} />
        <AssignAssetActions model={model} />
      </div>
    </div>
  );
}

function AssignAssetHeader({ model }: { model: AssetListController }) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 id="asset-assign-title" className="text-lg font-bold">
        {model.t("assets.assign_asset", "Assign Asset")}
      </h3>
      <button
        type="button"
        onClick={model.assignController.closeAssign}
        className="rounded-lg p-1 hover:bg-gray-100"
        aria-label={model.t("common.close", "Close")}
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function AssignAssetFields({ model }: { model: AssetListController }) {
  return (
    <div className="space-y-4 p-5">
      <AssignUserField model={model} />
      <TextInputField
        id="asset-assign-location"
        label={model.t("assets.location", "Location")}
        value={model.assignController.assignLocation}
        placeholder={model.t("assets.location_placeholder", "e.g. Room 101, Building A")}
        onChange={model.assignController.setAssignLocation}
      />
    </div>
  );
}

function AssignUserField({ model }: { model: AssetListController }) {
  const { assignableUsers, usersLoading, usersError } = model.queries;

  return (
    <div>
      <label htmlFor="asset-assign-user" className="mb-1 block text-xs font-medium text-gray-600">
        {model.t("assets.assign_to", "Assign To")} *
      </label>
      <select
        id="asset-assign-user"
        required
        value={model.assignController.assignToUserId}
        onChange={(event) => model.assignController.setAssignToUserId(event.target.value)}
        disabled={usersLoading || usersError}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="">
          {usersLoading
            ? model.t("assets.loading_users", "Loading users...")
            : model.t("assets.select_user", "Select a school user")}
        </option>
        {assignableUsers.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name || user.email} - {user.role}
          </option>
        ))}
      </select>
      {usersError ? (
        <p className="mt-2 text-xs text-red-600">
          {model.t("assets.users_error", "Could not load school users")}
        </p>
      ) : null}
    </div>
  );
}

function AssignAssetActions({ model }: { model: AssetListController }) {
  const disabled =
    model.mutations.assignAsset.isPending ||
    model.queries.usersLoading ||
    model.queries.usersError ||
    !model.assignController.assignToUserId;

  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={model.assignController.closeAssign}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
      >
        {model.t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={model.mutations.assignRecord}
        disabled={disabled}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
      >
        {model.mutations.assignAsset.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : null}
        {model.t("assets.assign", "Assign")}
      </button>
    </div>
  );
}

function DeleteAssetConfirm({ model }: { model: AssetListController }) {
  return (
    <ConfirmModal
      isOpen={Boolean(model.deleteTarget)}
      title={model.t("assets.delete_asset", "Delete Asset")}
      message={model.t(
        "assets.delete_asset_confirm",
        "This will permanently remove this asset record.",
      )}
      onConfirm={model.mutations.deleteRecord}
      onCancel={() => model.setDeleteTarget(null)}
      loading={model.mutations.deleteAsset.isPending}
    />
  );
}
