import {
  Eye,
  Loader2,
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
import { useMemo, useState } from "react";

import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import { useUsers } from "../../../hooks/admin-school/useUsers";
import {
  useAssets,
  useAssetStats,
  useAssignAsset,
  useCreateAsset,
  useDeleteAsset,
  useUnassignAsset,
  useUpdateAsset,
  type Asset,
  type AssetCategory,
  type AssetCondition,
  type AssetStatus,
  type CreateAssetPayload,
} from "../../../hooks/admin-school/useAssets";
import {
  adminAssetCategories,
  adminAssetConditions,
  adminAssetStatuses,
} from "../../../../shared/admin-assets";

const STATUS_COLORS: Record<string, string> = {
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  assigned: "bg-blue-50 text-blue-700 border-blue-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  retired: "bg-gray-100 text-gray-500 border-gray-200",
  lost: "bg-rose-50 text-rose-700 border-rose-200",
};
const CONDITION_COLORS: Record<string, string> = {
  new: "bg-emerald-50 text-emerald-700",
  excellent: "bg-emerald-50 text-emerald-700",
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
  icon: typeof Package;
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

const emptyForm: AssetFormState = {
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
    purchase_cost:
      asset.purchase_cost === null ? "" : String(asset.purchase_cost),
    warranty_expiry: asset.warranty_expiry ?? "",
    condition: asset.condition,
    location: asset.location ?? "",
    status: asset.status,
    notes: asset.notes ?? "",
  };
}

function buildAssetPayload(form: AssetFormState, includeEmpty: boolean) {
  if (!form.category) return null;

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

export default function AssetList() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AssetStatus | "all">("all");
  const [search, setSearch] = useState("");
  const assetFilters = useMemo(
    () => ({
      ...(activeTab === "all" ? {} : { status: activeTab }),
      ...(search.trim() ? { search: search.trim() } : {}),
    }),
    [activeTab, search],
  );
  const {
    data: assets,
    isLoading,
    isError,
  } = useAssets(assetFilters);
  const { data: stats, isError: statsError } = useAssetStats();
  const {
    data: usersData,
    isLoading: usersLoading,
    isError: usersError,
  } = useUsers({ limit: 100, sortBy: "name", sortDir: "asc" });
  const createAsset = useCreateAsset();
  const updateAsset = useUpdateAsset();
  const deleteAsset = useDeleteAsset();
  const assignAsset = useAssignAsset();
  const unassignAsset = useUnassignAsset();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<AssetFormState>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<Asset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [assignModal, setAssignModal] = useState<string | null>(null);
  const [assignToUserId, setAssignToUserId] = useState("");
  const [assignLocation, setAssignLocation] = useState("");

  const filtered = assets ?? [];
  const assignableUsers = usersData?.data ?? [];

  const openEdit = (a: Asset) => {
    setEditId(a.id);
    setForm(formFromAsset(a));
    setShowCreate(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error(t("assets.name_required", "Asset name is required"));
      return;
    }
    const payload = buildAssetPayload(form, !!editId);
    if (!payload) {
      toast.error(t("assets.category_required", "Asset category is required"));
      return;
    }

    try {
      if (editId) {
        await updateAsset.mutateAsync({ id: editId, ...payload });
        toast.success(t("assets.updated", "Asset updated"));
      } else {
        await createAsset.mutateAsync(payload);
        toast.success(t("assets.created", "Asset created"));
      }
      setShowCreate(false);
      setForm(emptyForm);
      setEditId(null);
    } catch (error) {
      const fallback = t("assets.save_failed", "Failed to save asset");
      toast.error(
        error instanceof Error ? errorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleAssign = async () => {
    if (!assignModal || !assignToUserId) return;
    const user = assignableUsers.find((candidate) => candidate.id === assignToUserId);
    if (!user) {
      toast.error(t("assets.assignee_required", "Select a school user"));
      return;
    }

    try {
      await assignAsset.mutateAsync({
        id: assignModal,
        assigned_to: user.id,
        assigned_to_name: user.name || user.email,
        ...(assignLocation.trim() ? { location: assignLocation.trim() } : {}),
      });
      toast.success(t("assets.assigned", "Asset assigned"));
      setAssignModal(null);
      setAssignToUserId("");
      setAssignLocation("");
    } catch (error) {
      const fallback = t("assets.assign_failed", "Failed to assign asset");
      toast.error(
        error instanceof Error ? errorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAsset.mutateAsync(deleteTarget);
      toast.success(t("assets.deleted", "Asset deleted"));
      setDeleteTarget(null);
    } catch (error) {
      const fallback = t("assets.delete_failed", "Failed to delete asset");
      toast.error(
        error instanceof Error ? errorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleUnassign = async (id: string) => {
    try {
      await unassignAsset.mutateAsync(id);
      toast.success(t("assets.unassigned", "Asset unassigned"));
    } catch (error) {
      const fallback = t("assets.unassign_failed", "Failed to unassign asset");
      toast.error(
        error instanceof Error ? errorMessage(error, fallback) : fallback,
      );
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError || statsError) return <ErrorState />;

  const summaryItems = [
    {
      key: "assets",
      label: t("assets.total_assets", "Total Assets"),
      value: stats?.total ?? assets?.length ?? 0,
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
  ] as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems.map((item) => ({ ...item }))}
        leading={TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"}`}
          >
            <tab.icon className="h-4 w-4" />
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      />

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">
            {t("assets.title", "Assets")}
          </h2>
          <button
            onClick={() => {
              setEditId(null);
              setForm(emptyForm);
              setShowCreate(true);
            }}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" /> {t("assets.add_asset", "Add Asset")}
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "assets.search_placeholder",
              "Search by name, tag, category...",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Table */}
        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("assets.asset", "Asset")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  {t("assets.category", "Category")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("assets.status", "Status")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  {t("assets.condition", "Condition")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  {t("assets.assigned_to", "Assigned To")}
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((a: Asset) => (
                  <tr
                    key={a.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <Package className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900 text-sm">
                            {a.name}
                          </div>
                          {a.asset_tag && (
                            <div className="text-xs text-gray-400">
                              {a.asset_tag}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell">
                      {a.category
                        ? t(`assets.categories.${a.category}`, a.category)
                        : t("common.empty_dash", "-")}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[a.status] || "bg-gray-100 text-gray-600 border-gray-200"}`}
                      >
                        {t(`assets.statuses.${a.status}`, a.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${CONDITION_COLORS[a.condition] || "bg-gray-50 text-gray-600"}`}
                      >
                        {a.condition
                          ? t(`assets.conditions.${a.condition}`, a.condition)
                          : t("common.empty_dash", "-")}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden lg:table-cell">
                      {a.assigned_to_name || t("common.empty_dash", "-")}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button
                          onClick={() => setDetailItem(a)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg"
                          aria-label={t("common.view", "View")}
                        >
                          <Eye className="w-4 h-4 text-gray-500" />
                        </button>
                        {a.status !== "assigned" ? (
                          <button
                            onClick={() => {
                              setAssignModal(a.id);
                              setAssignToUserId("");
                              setAssignLocation(a.location ?? "");
                            }}
                            className="p-1.5 hover:bg-blue-50 rounded-lg"
                            aria-label={t("assets.assign", "Assign")}
                          >
                            <UserCheck className="w-4 h-4 text-blue-500" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleUnassign(a.id)}
                            disabled={unassignAsset.isPending}
                            className="p-1.5 hover:bg-amber-50 rounded-lg"
                            aria-label={t("assets.unassign", "Unassign")}
                          >
                            <UserX className="w-4 h-4 text-amber-500" />
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(a)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg text-xs text-indigo-600 font-medium"
                          aria-label={t("common.edit", "Edit")}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(a.id)}
                          className="p-1.5 hover:bg-red-50 rounded-lg"
                          aria-label={t("common.delete", "Delete")}
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    {t("assets.no_assets_found", "No assets found")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail slide-over */}
      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("assets.asset_details", "Asset Details")}
                </h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.name}</div>
              {detailItem.asset_tag && (
                <div className="text-white/80 text-sm mt-1">
                  {detailItem.asset_tag}
                </div>
              )}
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  {
                    label: t("assets.category", "Category"),
                    value: t(
                      `assets.categories.${detailItem.category}`,
                      detailItem.category,
                    ),
                  },
                  { label: t("assets.brand", "Brand"), value: detailItem.brand },
                  { label: t("assets.model", "Model"), value: detailItem.model },
                  {
                    label: t("assets.serial_number_short", "Serial #"),
                    value: detailItem.serial_number,
                  },
                  {
                    label: t("assets.status", "Status"),
                    value: t(
                      `assets.statuses.${detailItem.status}`,
                      detailItem.status,
                    ),
                  },
                  {
                    label: t("assets.condition", "Condition"),
                    value: t(
                      `assets.conditions.${detailItem.condition}`,
                      detailItem.condition,
                    ),
                  },
                  { label: t("assets.location", "Location"), value: detailItem.location },
                  {
                    label: t("assets.assigned_to", "Assigned To"),
                    value: detailItem.assigned_to_name,
                  },
                  {
                    label: t("assets.purchase_date", "Purchase Date"),
                    value: detailItem.purchase_date
                      ? new Date(detailItem.purchase_date).toLocaleDateString()
                      : null,
                  },
                  {
                    label: t("assets.purchase_cost", "Purchase Cost"),
                    value: detailItem.purchase_cost !== null
                      ? `$${detailItem.purchase_cost.toLocaleString()}`
                      : null,
                  },
                  {
                    label: t("assets.warranty_expiry", "Warranty Expiry"),
                    value: detailItem.warranty_expiry
                      ? new Date(
                          detailItem.warranty_expiry,
                        ).toLocaleDateString()
                      : null,
                  },
                ]
                  .filter((f) => f.value)
                  .map(({ label, value }) => (
                    <div key={label}>
                      <span className="text-gray-400 text-xs uppercase block mb-1">
                        {label}
                      </span>
                      <span className="font-medium text-gray-900">{value}</span>
                    </div>
                  ))}
              </div>
              {detailItem.notes && (
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("assets.notes", "Notes")}
                  </span>
                  <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-xl">
                    {detailItem.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h3 className="font-bold text-lg">
                {editId
                  ? t("assets.edit_asset", "Edit Asset")
                  : t("assets.add_asset", "Add Asset")}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="p-1 hover:bg-gray-100 rounded-lg"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.name", "Name")} *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.asset_tag", "Asset Tag")}
                  </label>
                  <input
                    value={form.asset_tag}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, asset_tag: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.category", "Category")} *
                  </label>
                  <select
                    required
                    value={form.category}
                    onChange={(e) => {
                      const nextCategory =
                        adminAssetCategories.find(
                          (category) => category === e.target.value,
                        ) ?? "";
                      setForm((f) => ({
                        ...f,
                        category: nextCategory,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">
                      {t("assets.select_category", "Select category")}
                    </option>
                    {adminAssetCategories.map((category) => (
                      <option key={category} value={category}>
                        {t(`assets.categories.${category}`, category)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.brand", "Brand")}
                  </label>
                  <input
                    value={form.brand}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, brand: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.model", "Model")}
                  </label>
                  <input
                    value={form.model}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, model: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.serial_number", "Serial Number")}
                </label>
                <input
                  value={form.serial_number}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, serial_number: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.purchase_date", "Purchase Date")}
                  </label>
                  <input
                    type="date"
                    value={form.purchase_date}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, purchase_date: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.cost", "Cost")} ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.purchase_cost}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        purchase_cost: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.warranty_expiry", "Warranty Expiry")}
                  </label>
                  <input
                    type="date"
                    value={form.warranty_expiry}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        warranty_expiry: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("assets.condition", "Condition")}
                  </label>
                  <select
                    value={form.condition}
                    onChange={(e) => {
                      const nextCondition =
                        adminAssetConditions.find(
                          (condition) => condition === e.target.value,
                        ) ?? "good";
                      setForm((f) => ({
                        ...f,
                        condition: nextCondition,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminAssetConditions.map((condition) => (
                      <option key={condition} value={condition}>
                        {t(`assets.conditions.${condition}`, condition)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.location", "Location")}
                </label>
                <input
                  value={form.location}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, location: e.target.value }))
                  }
                  placeholder={t("assets.location_placeholder", "e.g. Room 101, Building A")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.status", "Status")}
                </label>
                <select
                  value={form.status}
                  onChange={(e) => {
                    const nextStatus =
                      adminAssetStatuses.find(
                        (status) => status === e.target.value,
                      ) ?? "available";
                    setForm((f) => ({ ...f, status: nextStatus }));
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  {adminAssetStatuses.map((status) => (
                    <option key={status} value={status}>
                      {t(`assets.statuses.${status}`, status)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.notes", "Notes")}
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={createAsset.isPending || updateAsset.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                {(createAsset.isPending || updateAsset.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                {editId ? t("common.update", "Update") : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign modal */}
      {assignModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm">
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("assets.assign_asset", "Assign Asset")}
              </h3>
              <button
                onClick={() => {
                  setAssignModal(null);
                  setAssignToUserId("");
                  setAssignLocation("");
                }}
                className="p-1 hover:bg-gray-100 rounded-lg"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.assign_to", "Assign To")} *
                </label>
                <select
                  required
                  value={assignToUserId}
                  onChange={(e) => setAssignToUserId(e.target.value)}
                  disabled={usersLoading || usersError}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">
                    {usersLoading
                      ? t("assets.loading_users", "Loading users...")
                      : t("assets.select_user", "Select a school user")}
                  </option>
                  {assignableUsers.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name || user.email} - {user.role}
                    </option>
                  ))}
                </select>
                {usersError && (
                  <p className="mt-2 text-xs text-red-600">
                    {t("assets.users_error", "Could not load school users")}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("assets.location", "Location")}
                </label>
                <input
                  value={assignLocation}
                  onChange={(e) => setAssignLocation(e.target.value)}
                  placeholder={t("assets.location_placeholder", "e.g. Room 101, Building A")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                onClick={() => {
                  setAssignModal(null);
                  setAssignToUserId("");
                  setAssignLocation("");
                }}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleAssign}
                disabled={assignAsset.isPending || usersLoading || usersError || !assignToUserId}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                {assignAsset.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("assets.assign", "Assign")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("assets.delete_asset", "Delete Asset")}
        message={t(
          "assets.delete_asset_confirm",
          "This will permanently remove this asset record.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteAsset.isPending}
      />
    </motion.div>
  );
}
