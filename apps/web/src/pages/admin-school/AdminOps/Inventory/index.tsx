import { isAxiosError } from "axios";
import {
  AlertTriangle,
  Eye,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminInventoryFilters,
  AdminInventoryItem,
  AdminInventoryStatus,
} from "../../../../../shared/admin-physical-ops";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useDeleteInventory, useInventory } from "../../../../hooks/admin-school/useAdminOps";
import AddInventoryItemModal from "./AddInventoryItemModal";

type Translate = ReturnType<typeof useTranslation>["t"];
type InventoryTabKey = "all" | AdminInventoryStatus;

interface InventoryStats {
  total: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
}

interface InventoryFilterState {
  activeTab: InventoryTabKey;
  search: string;
}

interface InventoryFilterActions {
  setActiveTab: (value: InventoryTabKey) => void;
  setSearch: (value: string) => void;
}

interface InventoryModalState {
  showAdd: boolean;
  editItem: AdminInventoryItem | null;
  detailItem: AdminInventoryItem | null;
  deleteTarget: string | null;
}

interface InventoryModalActions {
  openAdd: () => void;
  openEdit: (item: AdminInventoryItem) => void;
  closeEditor: () => void;
  showDetail: (item: AdminInventoryItem) => void;
  closeDetail: () => void;
  confirmDelete: (id: string) => void;
  cancelDelete: () => void;
}

interface InventoryPageActions {
  deleteSelected: () => void;
  retry: () => void;
}

interface InventoryPageModel {
  t: Translate;
  filters: InventoryFilterState;
  filterActions: InventoryFilterActions;
  modals: InventoryModalState;
  modalActions: InventoryModalActions;
  actions: InventoryPageActions;
  items: AdminInventoryItem[];
  stats: InventoryStats;
  summaryItems: SummaryChipItem[];
  isLoading: boolean;
  isError: boolean;
  isDeleting: boolean;
  isEditorOpen: boolean;
}

const STATUS_COLORS: Record<AdminInventoryStatus, string> = {
  "in-stock": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "low-stock": "bg-amber-50 text-amber-700 border-amber-200",
  "out-of-stock": "bg-rose-50 text-rose-700 border-rose-200",
};

const TABS: Array<{
  key: InventoryTabKey;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "all",
    labelKey: "admin_ops.inventory_tabs.all",
    fallback: "All Items",
  },
  {
    key: "low-stock",
    labelKey: "admin_ops.inventory_status.low-stock",
    fallback: "Low Stock",
  },
  {
    key: "out-of-stock",
    labelKey: "admin_ops.inventory_status.out-of-stock",
    fallback: "Out of Stock",
  },
];

export default function Inventory() {
  const model = useInventoryPageModel();

  if (model.isLoading) {
    return <InventoryLoading />;
  }

  if (model.isError) {
    return (
      <ErrorState
        message={model.t("admin_ops.inventory_load_failed", "Failed to load inventory items.")}
        onRetry={model.actions.retry}
      />
    );
  }

  return <InventoryView model={model} />;
}

function useInventoryPageModel(): InventoryPageModel {
  const { t } = useTranslation();
  const [filters, filterActions] = useInventoryFilters();
  const [modals, modalActions] = useInventoryModals();
  const inventoryFilters = useInventoryQueryFilters(filters);
  const inventoryQuery = useInventory(inventoryFilters);
  const statsQuery = useInventory();
  const deleteItem = useDeleteInventory();
  const stats = useInventoryStats(statsQuery.data);
  const summaryItems = useInventorySummaryItems(stats, t);
  const actions = useInventoryActions({
    t,
    deleteTarget: modals.deleteTarget,
    onDeleteComplete: modalActions.cancelDelete,
    refetch: inventoryQuery.refetch,
    refetchStats: statsQuery.refetch,
    deleteItem: (id) => deleteItem.mutateAsync(id),
  });

  return {
    t,
    filters,
    filterActions,
    modals,
    modalActions,
    actions,
    items: inventoryQuery.data ?? [],
    stats,
    summaryItems,
    isLoading: inventoryQuery.isLoading || statsQuery.isLoading,
    isError: inventoryQuery.isError || statsQuery.isError,
    isDeleting: deleteItem.isPending,
    isEditorOpen: modals.showAdd || Boolean(modals.editItem),
  };
}

function useInventoryFilters(): [InventoryFilterState, InventoryFilterActions] {
  const [activeTab, setActiveTab] = useState<InventoryTabKey>("all");
  const [search, setSearch] = useState("");

  return [
    { activeTab, search },
    { setActiveTab, setSearch },
  ];
}

function useInventoryModals(): [InventoryModalState, InventoryModalActions] {
  const [showAdd, setShowAdd] = useState(false);
  const [editItem, setEditItem] = useState<AdminInventoryItem | null>(null);
  const [detailItem, setDetailItem] = useState<AdminInventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  return [
    { showAdd, editItem, detailItem, deleteTarget },
    {
      openAdd: () => {
        setEditItem(null);
        setShowAdd(true);
      },
      openEdit: (item) => {
        setShowAdd(false);
        setEditItem(item);
      },
      closeEditor: () => {
        setShowAdd(false);
        setEditItem(null);
      },
      showDetail: setDetailItem,
      closeDetail: () => setDetailItem(null),
      confirmDelete: setDeleteTarget,
      cancelDelete: () => setDeleteTarget(null),
    },
  ];
}

function useInventoryQueryFilters(filters: InventoryFilterState) {
  return useMemo<AdminInventoryFilters>(() => {
    const queryFilters: AdminInventoryFilters = {};
    const trimmedSearch = filters.search.trim();
    if (filters.activeTab !== "all") {
      queryFilters.status = filters.activeTab;
    }
    if (trimmedSearch.length > 0) {
      queryFilters.search = trimmedSearch;
    }
    return queryFilters;
  }, [filters.activeTab, filters.search]);
}

function useInventoryStats(items: AdminInventoryItem[] | undefined) {
  return useMemo(() => summarizeInventory(items ?? []), [items]);
}

function useInventorySummaryItems(stats: InventoryStats, t: Translate) {
  return useMemo<SummaryChipItem[]>(
    () => [
      {
        key: "total",
        label: t("admin_ops.total_items", "Total Items"),
        value: stats.total,
        icon: Package,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "stocked",
        label: t("admin_ops.inventory_status.in-stock", "In Stock"),
        value: stats.inStock,
        icon: Package,
        iconClassName: "text-emerald-600",
        iconContainerClassName: "bg-emerald-50",
        surfaceClassName: "ring-emerald-100",
      },
      {
        key: "low",
        label: t("admin_ops.inventory_status.low-stock", "Low Stock"),
        value: stats.lowStock,
        icon: AlertTriangle,
        iconClassName: "text-amber-600",
        iconContainerClassName: "bg-amber-50",
        surfaceClassName: "ring-amber-100",
      },
      {
        key: "out",
        label: t("admin_ops.inventory_status.out-of-stock", "Out of Stock"),
        value: stats.outOfStock,
        icon: XCircle,
        iconClassName: "text-rose-600",
        iconContainerClassName: "bg-rose-50",
        surfaceClassName: "ring-rose-100",
      },
    ],
    [stats.inStock, stats.lowStock, stats.outOfStock, stats.total, t],
  );
}

function useInventoryActions({
  t,
  deleteTarget,
  onDeleteComplete,
  refetch,
  refetchStats,
  deleteItem,
}: {
  t: Translate;
  deleteTarget: string | null;
  onDeleteComplete: () => void;
  refetch: () => Promise<unknown>;
  refetchStats: () => Promise<unknown>;
  deleteItem: (id: string) => Promise<unknown>;
}): InventoryPageActions {
  const deleteSelected = () => {
    if (!deleteTarget) return;
    deleteItem(deleteTarget)
      .then(() => {
        toast.success(t("admin_ops.item_deleted", "Item deleted"));
        onDeleteComplete();
      })
      .catch((error: unknown) => {
        toast.error(mutationErrorMessage(error, t("admin_ops.item_delete_failed")));
      });
  };
  const retry = () => {
    refetch();
    refetchStats();
  };

  return { deleteSelected, retry };
}

function summarizeInventory(items: AdminInventoryItem[]): InventoryStats {
  const stats: InventoryStats = { total: 0, inStock: 0, lowStock: 0, outOfStock: 0 };

  for (const item of items) {
    stats.total += 1;
    if (item.status === "in-stock") stats.inStock += 1;
    if (item.status === "low-stock") stats.lowStock += 1;
    if (item.status === "out-of-stock") stats.outOfStock += 1;
  }

  return stats;
}

function InventoryLoading() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function InventoryView({ model }: { model: InventoryPageModel }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4"
    >
      <SummaryChipStrip items={model.summaryItems} />
      <InventoryPanel model={model} />
      <InventoryDetailDrawer
        item={model.modals.detailItem}
        onClose={model.modalActions.closeDetail}
        t={model.t}
      />
      <InventoryEditorDialog model={model} />
      <InventoryDeleteConfirm model={model} />
    </motion.div>
  );
}

function InventoryPanel({ model }: { model: InventoryPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100/80 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <InventoryTabs model={model} />
      <InventoryHeader model={model} />
      <InventorySearch
        value={model.filters.search}
        onChange={model.filterActions.setSearch}
        t={model.t}
      />
      <InventoryTable model={model} />
    </div>
  );
}

function InventoryTabs({ model }: { model: InventoryPageModel }) {
  return (
    <div className="mb-4 flex shrink-0 flex-wrap gap-1.5">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          onClick={() => model.filterActions.setActiveTab(tab.key)}
          className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
            model.filters.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {model.t(tab.labelKey, tab.fallback)}
          <TabCount keyName={tab.key} stats={model.stats} />
        </button>
      ))}
    </div>
  );
}

function TabCount({ keyName, stats }: { keyName: InventoryTabKey; stats: InventoryStats }) {
  if (keyName === "all") return null;

  return (
    <span className="ms-1.5 text-xs opacity-80">
      ({keyName === "low-stock" ? stats.lowStock : stats.outOfStock})
    </span>
  );
}

function InventoryHeader({ model }: { model: InventoryPageModel }) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {model.t("admin_ops.inventory", "Inventory")}
        </h2>
        <p className="mt-0.5 text-sm text-gray-500">
          {model.t(
            "admin_ops.inventory_summary_line",
            "{{total}} items - {{lowStock}} low stock - {{outOfStock}} depleted",
            {
              total: model.stats.total,
              lowStock: model.stats.lowStock,
              outOfStock: model.stats.outOfStock,
            },
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={model.modalActions.openAdd}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {model.t("admin_ops.add_item", "Add Item")}
      </button>
    </div>
  );
}

function InventorySearch({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (value: string) => void;
  t: Translate;
}) {
  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        placeholder={t("admin_ops.search_items_categories", "Search items, categories...")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function InventoryTable({ model }: { model: InventoryPageModel }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <InventoryTableHead t={model.t} />
        <InventoryTableBody model={model} />
      </table>
    </div>
  );
}

function InventoryTableHead({ t }: { t: Translate }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <InventoryHeaderCell>{t("admin_ops.item", "Item")}</InventoryHeaderCell>
        <InventoryHeaderCell className="hidden md:table-cell">
          {t("admin_ops.category", "Category")}
        </InventoryHeaderCell>
        <InventoryHeaderCell>{t("admin_ops.quantity_short", "Qty")}</InventoryHeaderCell>
        <InventoryHeaderCell className="hidden lg:table-cell">
          {t("admin_ops.minimum_quantity_short", "Min Qty")}
        </InventoryHeaderCell>
        <InventoryHeaderCell className="hidden lg:table-cell">
          {t("admin_ops.location", "Location")}
        </InventoryHeaderCell>
        <InventoryHeaderCell>{t("admin_ops.status", "Status")}</InventoryHeaderCell>
        <InventoryHeaderCell>{t("common.actions", "Actions")}</InventoryHeaderCell>
      </tr>
    </thead>
  );
}

function InventoryHeaderCell({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <th
      scope="col"
      className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${className ?? ""}`}
    >
      {children}
    </th>
  );
}

function InventoryTableBody({ model }: { model: InventoryPageModel }) {
  return (
    <tbody className="divide-y divide-gray-100">
      {model.items.length > 0 ? (
        model.items.map((item) => <InventoryRow key={item.id} item={item} model={model} />)
      ) : (
        <InventoryEmptyRow t={model.t} />
      )}
    </tbody>
  );
}

function InventoryRow({ item, model }: { item: AdminInventoryItem; model: InventoryPageModel }) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        <div className="text-sm font-medium text-gray-900">{item.item_name}</div>
        <div className="text-xs text-gray-400 md:hidden">{item.category}</div>
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
        {item.category || model.t("common.empty_dash", "-")}
      </td>
      <td className="px-4 py-3 text-sm font-bold text-gray-900">{item.quantity}</td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 lg:table-cell">
        {item.minimum_quantity}
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 lg:table-cell">
        {item.location || model.t("common.empty_dash", "-")}
      </td>
      <td className="px-4 py-3">
        <InventoryStatusBadge status={item.status} t={model.t} />
      </td>
      <td className="px-4 py-3">
        <InventoryRowActions item={item} model={model} />
      </td>
    </tr>
  );
}

function InventoryRowActions({
  item,
  model,
}: {
  item: AdminInventoryItem;
  model: InventoryPageModel;
}) {
  return (
    <div className="flex gap-1">
      <InventoryIconButton
        label={model.t("common.view", "View")}
        onClick={() => model.modalActions.showDetail(item)}
      >
        <Eye className="h-4 w-4 text-gray-500" />
      </InventoryIconButton>
      <InventoryIconButton
        label={model.t("common.edit", "Edit")}
        onClick={() => model.modalActions.openEdit(item)}
        className="hover:bg-indigo-50"
      >
        <Pencil className="h-4 w-4 text-indigo-500" />
      </InventoryIconButton>
      <InventoryIconButton
        label={model.t("common.delete", "Delete")}
        onClick={() => model.modalActions.confirmDelete(item.id)}
        className="hover:bg-red-50"
      >
        <Trash2 className="h-4 w-4 text-red-400" />
      </InventoryIconButton>
    </div>
  );
}

function InventoryIconButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg p-1.5 hover:bg-gray-100 ${className ?? ""}`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

function InventoryEmptyRow({ t }: { t: Translate }) {
  return (
    <tr>
      <td colSpan={7} className="py-12 text-center text-gray-400">
        {t("admin_ops.no_inventory_items_found", "No items found")}
      </td>
    </tr>
  );
}

function InventoryDetailDrawer({
  item,
  onClose,
  t,
}: {
  item: AdminInventoryItem | null;
  onClose: () => void;
  t: Translate;
}) {
  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <InventoryDetailPanel item={item} onClose={onClose} t={t} />
    </div>
  );
}

function InventoryDetailPanel({
  item,
  onClose,
  t,
}: {
  item: AdminInventoryItem;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <aside
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-detail-title"
      className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
    >
      <InventoryDetailHeader item={item} onClose={onClose} t={t} />
      <InventoryDetailContent item={item} t={t} />
    </aside>
  );
}

function InventoryDetailHeader({
  item,
  onClose,
  t,
}: {
  item: AdminInventoryItem;
  onClose: () => void;
  t: Translate;
}) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="inventory-detail-title" className="text-lg font-bold">
          {t("admin_ops.item_details", "Item Details")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={t("common.close", "Close")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{item.item_name}</div>
    </div>
  );
}

function InventoryDetailContent({ item, t }: { item: AdminInventoryItem; t: Translate }) {
  return (
    <div className="space-y-4 p-6">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <InventoryDetailValue label={t("admin_ops.category", "Category")}>
          {item.category || t("common.empty_dash", "-")}
        </InventoryDetailValue>
        <InventoryDetailValue label={t("admin_ops.status", "Status")}>
          <InventoryStatusBadge status={item.status} t={t} />
        </InventoryDetailValue>
        <InventoryDetailValue
          label={t("admin_ops.quantity", "Quantity")}
          valueClassName="font-bold text-lg"
        >
          {item.quantity}
        </InventoryDetailValue>
        <InventoryDetailValue label={t("admin_ops.minimum_quantity", "Min. Quantity")}>
          {item.minimum_quantity}
        </InventoryDetailValue>
        <InventoryDetailValue label={t("admin_ops.unit", "Unit")}>
          {item.unit || t("common.empty_dash", "-")}
        </InventoryDetailValue>
        <InventoryDetailValue label={t("admin_ops.location", "Location")}>
          {item.location || t("common.empty_dash", "-")}
        </InventoryDetailValue>
      </div>
    </div>
  );
}

function InventoryDetailValue({
  label,
  valueClassName,
  children,
}: {
  label: string;
  valueClassName?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <span className="mb-1 block text-xs uppercase text-gray-400">{label}</span>
      <span className={`font-medium ${valueClassName ?? ""}`}>{children}</span>
    </div>
  );
}

function InventoryStatusBadge({ status, t }: { status: AdminInventoryStatus; t: Translate }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
    >
      {t(`admin_ops.inventory_status.${status}`, formatInventoryStatus(status))}
    </span>
  );
}

function InventoryEditorDialog({ model }: { model: InventoryPageModel }) {
  if (!model.isEditorOpen) return null;

  return (
    <AddInventoryItemModal
      isOpen={model.isEditorOpen}
      item={model.modals.editItem}
      onClose={model.modalActions.closeEditor}
    />
  );
}

function InventoryDeleteConfirm({ model }: { model: InventoryPageModel }) {
  return (
    <ConfirmModal
      isOpen={Boolean(model.modals.deleteTarget)}
      title={model.t("admin_ops.delete_item", "Delete Item")}
      message={model.t("admin_ops.delete_item_confirm", "Are you sure? This cannot be undone.")}
      onConfirm={model.actions.deleteSelected}
      onCancel={model.modalActions.cancelDelete}
      loading={model.isDeleting}
    />
  );
}

function formatInventoryStatus(status: AdminInventoryStatus) {
  return status
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function mutationErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}
