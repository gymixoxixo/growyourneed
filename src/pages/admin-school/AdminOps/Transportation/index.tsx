import {
  Bus,
  Eye,
  Hash,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  User,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useDeleteTransportation,
  useTransportation,
} from "../../../../hooks/admin-school/useAdminOps";
import type { Transportation as TransportationRoute } from "../../../../types";
import AddRouteModal from "./AddRouteModal";

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  active: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
  },
  inactive: {
    badge: "bg-gray-100 text-gray-500 border-gray-200",
    dot: "bg-gray-400",
  },
  maintenance: {
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
  },
};

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
  { key: "maintenance", label: "Maintenance" },
];

export default function Transportation() {
  const { t } = useTranslation();
  const { data: routes, isLoading, isError } = useTransportation();
  const deleteRoute = useDeleteTransportation();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [detailItem, setDetailItem] = useState<TransportationRoute | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (routes ?? []).filter((r) => {
    const matchTab = activeTab === "all" || r.status === activeTab;
    const matchSearch =
      !search ||
      r.route_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.driver_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.vehicle_number?.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: routes?.length ?? 0,
      active: routes?.filter((r) => r.status === "active").length ?? 0,
      inactive: routes?.filter((r) => r.status === "inactive").length ?? 0,
      maintenance:
        routes?.filter((r) => r.status === "maintenance").length ?? 0,
      totalCapacity:
        routes?.reduce((s: number, r) => s + (r.capacity || 0), 0) ?? 0,
    }),
    [routes],
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRoute.mutateAsync(deleteTarget);
      toast.success("Route deleted");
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
      className="flex-1 flex flex-col min-h-0 gap-3 lg:gap-4 overflow-y-auto lg:overflow-hidden px-1 sm:px-2 md:px-4 lg:px-5 pb-6 lg:pb-0"
    >
      {/* ═══ ROW 1 — Stat Cards ═══ */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 lg:gap-3 shrink-0">
        <div className="bg-linear-to-br from-indigo-500 via-indigo-600 to-indigo-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-indigo-500/20 hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 transition-all duration-300">
          <div className="absolute top-0 inset-e-0 w-24 h-24 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
          <div className="absolute bottom-0 inset-s-0 w-16 h-16 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
              <Bus className="w-5 h-5" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-[0.15em] text-indigo-100 font-semibold mb-0.5">
              Total Routes
            </p>
            <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
              {stats.total}
            </h3>
          </div>
        </div>

        <div className="bg-linear-to-br from-emerald-500 via-emerald-600 to-emerald-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-emerald-500/20 hover:shadow-xl hover:shadow-emerald-500/30 hover:-translate-y-0.5 transition-all duration-300">
          <div className="absolute top-0 inset-e-0 w-24 h-24 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
          <div className="absolute bottom-0 inset-s-0 w-16 h-16 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
              <MapPin className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm border border-white/25 text-white">
              {stats.total > 0
                ? Math.round((stats.active / stats.total) * 100)
                : 0}
              %
            </span>
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-[0.15em] text-emerald-100 font-semibold mb-0.5">
              Active Routes
            </p>
            <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
              {stats.active}
            </h3>
          </div>
        </div>

        <div className="bg-linear-to-br from-amber-500 via-amber-600 to-orange-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-amber-500/20 hover:shadow-xl hover:shadow-amber-500/30 hover:-translate-y-0.5 transition-all duration-300">
          <div className="absolute top-0 inset-e-0 w-24 h-24 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
          <div className="absolute bottom-0 inset-s-0 w-16 h-16 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-[0.15em] text-amber-100 font-semibold mb-0.5">
              In Maintenance
            </p>
            <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
              {stats.maintenance}
            </h3>
          </div>
        </div>

        <div className="bg-linear-to-br from-violet-500 via-violet-600 to-purple-700 rounded-2xl p-4 relative overflow-clip group shadow-lg shadow-violet-500/20 hover:shadow-xl hover:shadow-violet-500/30 hover:-translate-y-0.5 transition-all duration-300">
          <div className="absolute top-0 inset-e-0 w-24 h-24 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
          <div className="absolute bottom-0 inset-s-0 w-16 h-16 bg-white/5 rounded-full blur-xl translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-white/15 backdrop-blur-sm rounded-xl border border-white/20 text-white group-hover:scale-110 transition-transform duration-300">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[10px] uppercase tracking-[0.15em] text-violet-100 font-semibold mb-0.5">
              Total Capacity
            </p>
            <h3 className="text-2xl lg:text-3xl font-bold tracking-tight text-white">
              {stats.totalCapacity.toLocaleString()}
              <span className="text-sm font-medium text-white/70 ms-1">
                seats
              </span>
            </h3>
          </div>
        </div>
      </div>

      {/* ═══ ROW 2 — Controls + Route Cards ═══ */}
      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100/80 flex flex-col min-h-0 overflow-hidden">
        {/* Header bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 lg:p-5 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {t("admin_ops.transportation", "Transportation Routes")}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Manage all bus routes, drivers, and vehicle assignments
            </p>
          </div>
          <button
            onClick={() => setShowAdd(true)}
            className="bg-linear-to-r from-indigo-600 to-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-indigo-800 flex items-center gap-2 cursor-pointer shrink-0 shadow-sm shadow-indigo-500/25 hover:shadow-md hover:shadow-indigo-500/30 transition-all duration-300"
          >
            <Plus className="w-4 h-4" /> Add Route
          </button>
        </div>

        {/* Filter + Search bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 px-4 lg:px-5 py-3 border-b border-gray-50 shrink-0">
          <div className="flex gap-1 bg-gray-50 p-1 rounded-xl border border-gray-100 shrink-0">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all ${
                  activeTab === tab.key
                    ? "text-gray-900 bg-white shadow-sm border border-gray-200"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search routes, drivers, vehicles..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-300 focus:bg-white transition-all"
            />
          </div>
          <div className="text-xs text-gray-400 font-medium shrink-0">
            {filtered.length} route{filtered.length !== 1 ? "s" : ""}
          </div>
        </div>

        {/* Route cards grid */}
        <div className="flex-1 min-h-0 overflow-auto p-4 lg:p-5">
          {filtered.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filtered.map((r, index) => (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                  key={r.id}
                  className="bg-white border border-gray-100 rounded-2xl p-4 hover:shadow-md hover:border-indigo-200/60 transition-all duration-300 group flex flex-col"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-linear-to-br from-indigo-50 to-indigo-100 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                        <Bus className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">
                          {r.route_name}
                        </h3>
                        <span className="text-[11px] text-gray-400">
                          {r.vehicle_number || "No vehicle assigned"}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${STATUS_STYLES[r.status]?.badge ?? STATUS_STYLES.inactive.badge}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${STATUS_STYLES[r.status]?.dot ?? STATUS_STYLES.inactive.dot}`}
                      />
                      {r.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-4 flex-1">
                    <div className="flex items-center gap-2 p-2 bg-gray-50/80 rounded-lg">
                      <User className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs text-gray-600 truncate">
                        {r.driver_name || "No driver"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 p-2 bg-gray-50/80 rounded-lg">
                      <Users className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs text-gray-600">
                        {r.capacity ?? 0} seats
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-gray-100/80">
                    <button
                      onClick={() => setDetailItem(r)}
                      className="flex-1 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-700 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Details
                    </button>
                    <button
                      onClick={() => setDeleteTarget(r.id)}
                      className="bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-600 py-2 px-3 rounded-xl text-xs transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Bus className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No routes found</p>
              <p className="text-xs mt-1">
                {search
                  ? "Try a different search term"
                  : "Add your first route to get started"}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ═══ Detail Slide Panel ═══ */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex justify-end"
            onClick={() => setDetailItem(null)}
          >
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 bg-linear-to-br from-indigo-600 via-indigo-700 to-purple-700 text-white relative overflow-clip">
                <div className="absolute top-0 inset-e-0 w-32 h-32 bg-white/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2" />
                <div className="flex items-center justify-between mb-4 relative z-10">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-white/80">
                    Route Details
                  </h2>
                  <button
                    onClick={() => setDetailItem(null)}
                    className="p-2 hover:bg-white/10 rounded-xl transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="relative z-10 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                    <Bus className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">
                      {detailItem.route_name}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1.5 mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/20 backdrop-blur-sm border border-white/25`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${detailItem.status === "active" ? "bg-emerald-400" : detailItem.status === "maintenance" ? "bg-amber-400" : "bg-gray-300"}`}
                      />
                      {detailItem.status}
                    </span>
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      Driver
                    </span>
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.driver_name || "Not assigned"}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      Vehicle
                    </span>
                    <div className="flex items-center gap-2">
                      <Hash className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.vehicle_number || "Not assigned"}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      Capacity
                    </span>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.capacity ?? 0} seats
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      Created
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {detailItem.created_at
                        ? new Date(detailItem.created_at).toLocaleDateString()
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showAdd && (
        <AddRouteModal isOpen={showAdd} onClose={() => setShowAdd(false)} />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Route"
        message="Are you sure? This cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteRoute.isPending}
      />
    </motion.div>
  );
}
