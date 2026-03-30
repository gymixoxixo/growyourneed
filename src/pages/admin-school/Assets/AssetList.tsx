import {
  Eye,
  Loader2,
  Package,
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
import { useState } from "react";

import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useAssets,
  useAssetStats,
  useAssignAsset,
  useCreateAsset,
  useDeleteAsset,
  useUnassignAsset,
  useUpdateAsset,
  type Asset,
  type CreateAssetPayload,
} from "../../../hooks/admin-school/useAssets";

const STATUS_COLORS: Record<string, string> = {
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  assigned: "bg-blue-50 text-blue-700 border-blue-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  retired: "bg-gray-100 text-gray-500 border-gray-200",
};
const CONDITION_COLORS: Record<string, string> = {
  excellent: "bg-emerald-50 text-emerald-700",
  good: "bg-blue-50 text-blue-700",
  fair: "bg-amber-50 text-amber-700",
  poor: "bg-rose-50 text-rose-700",
};

const TABS = [
  { key: "all", label: "All", icon: Package },
  { key: "available", label: "Available", icon: Tag },
  { key: "assigned", label: "Assigned", icon: UserCheck },
  { key: "maintenance", label: "Maintenance", icon: Wrench },
];

const emptyForm: CreateAssetPayload = {
  name: "",
  asset_tag: "",
  category: "",
  brand: "",
  model: "",
  serial_number: "",
  purchase_date: "",
  purchase_cost: 0,
  warranty_expiry: "",
  condition: "good",
  location: "",
  status: "available",
  notes: "",
};

export default function AssetList() {
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const {
    data: assets,
    isLoading,
    isError,
  } = useAssets(activeTab === "all" ? undefined : { status: activeTab });
  const { data: stats } = useAssetStats();
  const createAsset = useCreateAsset();
  const updateAsset = useUpdateAsset();
  const deleteAsset = useDeleteAsset();
  const assignAsset = useAssignAsset();
  const unassignAsset = useUnassignAsset();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateAssetPayload>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<Asset | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [assignModal, setAssignModal] = useState<string | null>(null);
  const [assignTo, setAssignTo] = useState({
    assigned_to: "",
    assigned_to_name: "",
  });

  const filtered = (assets ?? []).filter(
    (a: Asset) =>
      !search ||
      a.name?.toLowerCase().includes(search.toLowerCase()) ||
      a.asset_tag?.toLowerCase().includes(search.toLowerCase()) ||
      a.category?.toLowerCase().includes(search.toLowerCase()),
  );

  const openEdit = (a: Asset) => {
    setEditId(a.id);
    setForm({
      name: a.name,
      asset_tag: a.asset_tag,
      category: a.category,
      brand: a.brand,
      model: a.model,
      serial_number: a.serial_number,
      purchase_date: a.purchase_date,
      purchase_cost: a.purchase_cost,
      warranty_expiry: a.warranty_expiry,
      condition: a.condition,
      location: a.location,
      status: a.status,
      notes: a.notes,
    });
    setShowCreate(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editId) {
        await updateAsset.mutateAsync({ id: editId, ...form });
        toast.success("Asset updated");
      } else {
        await createAsset.mutateAsync(form);
        toast.success("Asset created");
      }
      setShowCreate(false);
      setForm(emptyForm);
      setEditId(null);
    } catch {
      toast.error("Failed");
    }
  };

  const handleAssign = async () => {
    if (!assignModal || !assignTo.assigned_to) return;
    try {
      await assignAsset.mutateAsync({ id: assignModal, ...assignTo });
      toast.success("Assigned");
      setAssignModal(null);
      setAssignTo({ assigned_to: "", assigned_to_name: "" });
    } catch {
      toast.error("Failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAsset.mutateAsync(deleteTarget);
      toast.success("Deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed");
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
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 shrink-0">
        {[
          {
            label: "Total Assets",
            value: stats?.total_assets ?? assets?.length ?? 0,
            icon: Package,
            from: "from-indigo-500",
            to: "to-indigo-700",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Assigned",
            value: stats?.assigned_assets ?? 0,
            icon: UserCheck,
            from: "from-blue-500",
            to: "to-blue-700",
            shadow: "shadow-blue-500/20",
          },
          {
            label: "Total Value",
            value: `$${(stats?.total_value ?? 0).toLocaleString()}`,
            icon: Tag,
            from: "from-emerald-500",
            to: "to-emerald-700",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Categories",
            value: stats?.by_category?.length ?? 0,
            icon: Wrench,
            from: "from-purple-500",
            to: "to-purple-700",
            shadow: "shadow-purple-500/20",
          },
        ].map((s, i) => (
          <div
            key={i}
            className={`bg-linear-to-br ${s.from} ${s.to} rounded-2xl p-5 text-white shadow-lg ${s.shadow} relative overflow-hidden`}
          >
            <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
            <p className="text-sm font-medium text-white/80">{s.label}</p>
            <p className="text-2xl font-bold mt-1">{s.value}</p>
            <s.icon className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 shrink-0">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${activeTab === tab.key ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"}`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">Assets</h2>
          <button
            onClick={() => {
              setEditId(null);
              setForm(emptyForm);
              setShowCreate(true);
            }}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Asset
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, tag, category..."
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
                  Asset
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  Category
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Status
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Condition
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Assigned To
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Actions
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
                      {a.category || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[a.status] || "bg-gray-100 text-gray-600 border-gray-200"}`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${CONDITION_COLORS[a.condition] || "bg-gray-50 text-gray-600"}`}
                      >
                        {a.condition || "—"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden lg:table-cell">
                      {a.assigned_to_name || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button
                          onClick={() => setDetailItem(a)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg"
                        >
                          <Eye className="w-4 h-4 text-gray-500" />
                        </button>
                        {a.status !== "assigned" ? (
                          <button
                            onClick={() => setAssignModal(a.id)}
                            className="p-1.5 hover:bg-blue-50 rounded-lg"
                          >
                            <UserCheck className="w-4 h-4 text-blue-500" />
                          </button>
                        ) : (
                          <button
                            onClick={() => {
                              unassignAsset.mutate(a.id);
                            }}
                            className="p-1.5 hover:bg-amber-50 rounded-lg"
                          >
                            <UserX className="w-4 h-4 text-amber-500" />
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(a)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg text-xs text-indigo-600 font-medium"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteTarget(a.id)}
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
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No assets found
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
                <h2 className="text-lg font-bold">Asset Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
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
                  { label: "Category", value: detailItem.category },
                  { label: "Brand", value: detailItem.brand },
                  { label: "Model", value: detailItem.model },
                  { label: "Serial #", value: detailItem.serial_number },
                  { label: "Status", value: detailItem.status },
                  { label: "Condition", value: detailItem.condition },
                  { label: "Location", value: detailItem.location },
                  { label: "Assigned To", value: detailItem.assigned_to_name },
                  {
                    label: "Purchase Date",
                    value: detailItem.purchase_date
                      ? new Date(detailItem.purchase_date).toLocaleDateString()
                      : null,
                  },
                  {
                    label: "Purchase Cost",
                    value: detailItem.purchase_cost
                      ? `$${detailItem.purchase_cost.toLocaleString()}`
                      : null,
                  },
                  {
                    label: "Warranty Expiry",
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
                    Notes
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
                {editId ? "Edit Asset" : "Add Asset"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Name *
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
                    Asset Tag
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
                    Category
                  </label>
                  <input
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value }))
                    }
                    placeholder="e.g. Electronics, Furniture"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Brand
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
                    Model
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
                  Serial Number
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
                    Purchase Date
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
                    Cost ($)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.purchase_cost || ""}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        purchase_cost: parseFloat(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Warranty Expiry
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
                    Condition
                  </label>
                  <select
                    value={form.condition}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, condition: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="excellent">Excellent</option>
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                    <option value="poor">Poor</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Location
                </label>
                <input
                  value={form.location}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, location: e.target.value }))
                  }
                  placeholder="e.g. Room 101, Building A"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Notes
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
                Cancel
              </button>
              <button
                type="submit"
                disabled={createAsset.isPending || updateAsset.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50 flex items-center gap-2"
              >
                {(createAsset.isPending || updateAsset.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                {editId ? "Update" : "Create"}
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
              <h3 className="font-bold text-lg">Assign Asset</h3>
              <button
                onClick={() => setAssignModal(null)}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Assign To (User ID) *
                </label>
                <input
                  required
                  value={assignTo.assigned_to}
                  onChange={(e) =>
                    setAssignTo((a) => ({ ...a, assigned_to: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Name
                </label>
                <input
                  value={assignTo.assigned_to_name}
                  onChange={(e) =>
                    setAssignTo((a) => ({
                      ...a,
                      assigned_to_name: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                onClick={() => setAssignModal(null)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={handleAssign}
                disabled={assignAsset.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 disabled:opacity-50"
              >
                Assign
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Asset"
        message="This will permanently remove this asset record."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
