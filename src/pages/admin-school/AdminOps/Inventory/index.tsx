import {
  AlertTriangle,
  Eye,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useDeleteInventory,
  useInventory,
} from "../../../../hooks/admin-school/useAdminOps";
import type { InventoryItem } from "../../../../types";
import AddInventoryItemModal from "./AddInventoryItemModal";

const STATUS_COLORS: Record<string, string> = {
  "in-stock": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "low-stock": "bg-amber-50 text-amber-700 border-amber-200",
  "out-of-stock": "bg-rose-50 text-rose-700 border-rose-200",
};

const TABS = [
  { key: "all", label: "All Items", icon: Package },
  { key: "low-stock", label: "Low Stock", icon: AlertTriangle },
  { key: "out-of-stock", label: "Out of Stock", icon: XCircle },
];

export default function Inventory() {
  const { t } = useTranslation();
  const { data: items, isLoading, isError } = useInventory();
  const deleteItem = useDeleteInventory();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (items ?? []).filter((item) => {
    const matchTab = activeTab === "all" || item.status === activeTab;
    const matchSearch =
      !search ||
      item.item_name?.toLowerCase().includes(search.toLowerCase()) ||
      item.category?.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: items?.length ?? 0,
      inStock: items?.filter((i) => i.status === "in-stock").length ?? 0,
      lowStock: items?.filter((i) => i.status === "low-stock").length ?? 0,
      outOfStock: items?.filter((i) => i.status === "out-of-stock").length ?? 0,
    }),
    [items],
  );
  const summaryItems = [
    {
      key: "total",
      label: "Total Items",
      value: stats.total,
      icon: Package,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "stocked",
      label: "In Stock",
      value: stats.inStock,
      icon: Package,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "low",
      label: "Low Stock",
      value: stats.lowStock,
      icon: AlertTriangle,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "out",
      label: "Out of Stock",
      value: stats.outOfStock,
      icon: XCircle,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
  ] as const;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteItem.mutateAsync(deleteTarget);
      toast.success("Item deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed to delete");
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
        {/* Inline Filter Tabs */}
        <div className="flex gap-1.5 mb-4 shrink-0 flex-wrap">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {tab.label}
              {tab.key !== "all" && (
                <span className="ms-1.5 text-xs opacity-80">
                  ({tab.key === "low-stock" ? stats.lowStock : stats.outOfStock}
                  )
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admin_ops.inventory", "Inventory")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {stats.total} items &middot; {stats.lowStock} low stock &middot;{" "}
              {stats.outOfStock} depleted
            </p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" /> Add Item
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search items, categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Item
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  Category
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Qty
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Min Qty
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Location
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Status
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-gray-900 text-sm">
                        {item.item_name}
                      </div>
                      <div className="text-xs text-gray-400 md:hidden">
                        {item.category}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell">
                      {item.category || "—"}
                    </td>
                    <td className="py-3 px-4 text-sm font-bold text-gray-900">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden lg:table-cell">
                      {item.minimum_quantity}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden lg:table-cell">
                      {item.location || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[item.status] || "bg-gray-50 text-gray-600 border-gray-200"}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button
                          onClick={() => setDetailItem(item)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg"
                        >
                          <Eye className="w-4 h-4 text-gray-500" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(item.id)}
                          className="p-1.5 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-400">
                    No items found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
                <h2 className="text-lg font-bold">Item Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.item_name}</div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Category
                  </span>
                  <span className="font-medium">
                    {detailItem.category || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Status
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {detailItem.status}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Quantity
                  </span>
                  <span className="font-bold text-lg">
                    {detailItem.quantity}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Min Quantity
                  </span>
                  <span className="font-medium">
                    {detailItem.minimum_quantity}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Unit
                  </span>
                  <span className="font-medium">{detailItem.unit || "—"}</span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Location
                  </span>
                  <span className="font-medium">
                    {detailItem.location || "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <AddInventoryItemModal
          isOpen={showAdd}
          onClose={() => setShowAdd(false)}
        />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Item"
        message="Are you sure? This cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteItem.isPending}
      />
    </motion.div>
  );
}
