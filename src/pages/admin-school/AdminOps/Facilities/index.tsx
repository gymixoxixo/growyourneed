import {
  Building2,
  Eye,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useBuildings,
  useDeleteBuilding,
  useDeleteFacility,
  useFacilities,
} from "../../../../hooks/admin-school/useAdminOps";
import type {
  AdminBuilding,
  AdminBuildingStatus,
  AdminFacility,
  AdminFacilityDetailItem,
  AdminFacilityStatus,
} from "../../../../../shared/admin-physical-ops";
import AddBuildingModal from "./AddBuildingModal";
import AddSpaceModal from "./AddSpaceModal";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  under_construction: "bg-amber-50 text-amber-700 border-amber-200",
  renovation: "bg-blue-50 text-blue-700 border-blue-200",
  maintenance: "bg-amber-50 text-amber-700 border-amber-200",
  occupied: "bg-rose-50 text-rose-700 border-rose-200",
  reserved: "bg-purple-50 text-purple-700 border-purple-200",
  decommissioned: "bg-gray-100 text-gray-500 border-gray-200",
};

type FacilitiesTabKey = "buildings" | "spaces";

const TABS: Array<{
  key: FacilitiesTabKey;
  labelKey: string;
  fallback: string;
  icon: typeof Building2;
}> = [
  {
    key: "buildings",
    labelKey: "admin_ops.buildings",
    fallback: "Buildings",
    icon: Building2,
  },
  {
    key: "spaces",
    labelKey: "admin_ops.spaces",
    fallback: "Spaces",
    icon: Layers,
  },
];

function formatStatus(status: AdminBuildingStatus | AdminFacilityStatus) {
  return status
    .split("_")
    .join(" ")
    .split("-")
    .join(" ");
}

function mutationErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

export default function Facilities() {
  const { t } = useTranslation();
  const {
    data: buildings,
    isLoading: bLoading,
    isError: bError,
    refetch: refetchBuildings,
  } = useBuildings();
  const {
    data: facilities,
    isLoading: fLoading,
    isError: fError,
    refetch: refetchFacilities,
  } = useFacilities();
  const deleteBuilding = useDeleteBuilding();
  const deleteFacility = useDeleteFacility();

  const [activeTab, setActiveTab] = useState<FacilitiesTabKey>("buildings");
  const [search, setSearch] = useState("");
  const [showAddBuilding, setShowAddBuilding] = useState(false);
  const [showAddSpace, setShowAddSpace] = useState(false);
  const [editBuilding, setEditBuilding] = useState<AdminBuilding | null>(null);
  const [editSpace, setEditSpace] = useState<AdminFacility | null>(null);

  const facStats = useMemo(() => {
    const totalBuildings = buildings?.length ?? 0;
    const totalSpaces = facilities?.length ?? 0;
    const available = (facilities ?? []).filter(
      (f: AdminFacility) => f.status === "available",
    ).length;
    return { totalBuildings, totalSpaces, available };
  }, [buildings, facilities]);
  const summaryItems = [
    {
      key: "buildings",
      label: t("admin_ops.buildings", "Buildings"),
      value: facStats.totalBuildings,
      icon: Building2,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "spaces",
      label: t("admin_ops.spaces", "Spaces"),
      value: facStats.totalSpaces,
      icon: Layers,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
    {
      key: "available",
      label: t("admin_ops.space_status.available", "Available"),
      value: facStats.available,
      icon: MapPin,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
  ] as const;
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    type: "building" | "space";
  } | null>(null);
  const [detailItem, setDetailItem] = useState<AdminFacilityDetailItem | null>(null);

  const filteredBuildings = (buildings ?? []).filter(
    (b) =>
      !search ||
      b.name?.toLowerCase().includes(search.toLowerCase()) ||
      b.code?.toLowerCase().includes(search.toLowerCase()),
  );
  const filteredFacilities = (facilities ?? []).filter(
    (f) =>
      !search ||
      f.name?.toLowerCase().includes(search.toLowerCase()) ||
      f.type?.toLowerCase().includes(search.toLowerCase()),
  );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === "building")
        await deleteBuilding.mutateAsync(deleteTarget.id);
      else await deleteFacility.mutateAsync(deleteTarget.id);
      toast.success(t("admin_ops.physical_ops_deleted", "Deleted successfully"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? mutationErrorMessage(
              error,
              t("admin_ops.physical_ops_delete_failed", "Failed to delete"),
            )
          : t("admin_ops.physical_ops_delete_failed", "Failed to delete"),
      );
    }
  };

  const isLoading = bLoading || fLoading;
  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (bError || fError) {
    return (
      <ErrorState
        message={t(
          "admin_ops.physical_ops_load_failed",
          "Failed to load buildings and spaces.",
        )}
        onRetry={() => {
          void refetchBuildings();
          void refetchFacilities();
        }}
      />
    );
  }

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
              {t(tab.labelKey, tab.fallback)}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {activeTab === "buildings"
                ? t("admin_ops.buildings", "Buildings")
                : t("admin_ops.spaces_rooms", "Spaces & Rooms")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {activeTab === "buildings"
                ? t("admin_ops.building_count", "{{count}} buildings", {
                    count: buildings?.length ?? 0,
                  })
                : t("admin_ops.space_count", "{{count}} spaces", {
                    count: facilities?.length ?? 0,
                  })}
            </p>
          </div>
          <button
            onClick={() =>
              activeTab === "buildings"
                ? setShowAddBuilding(true)
                : setShowAddSpace(true)
            }
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {activeTab === "buildings"
              ? t("admin_ops.add_building", "Add Building")
              : t("admin_ops.add_space", "Add Space")}
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("common.search", "Search...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {activeTab === "buildings" ? (
          <div className="flex-1 min-h-0 overflow-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
              {filteredBuildings.length > 0 ? (
                filteredBuildings.map((b) => (
                  <div
                    key={b.id}
                    className="border border-gray-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all bg-white group flex flex-col"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="inline-block px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg mb-2">
                          {b.code || t("common.not_available", "N/A")}
                        </span>
                        <h3 className="text-lg font-bold text-gray-900">
                          {b.name}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-medium border ${STATUS_COLORS[b.status] || "bg-gray-50 text-gray-600 border-gray-200"}`}
                      >
                        {t(
                          `admin_ops.building_status.${b.status}`,
                          formatStatus(b.status),
                        )}
                      </span>
                    </div>
                    {b.address && (
                      <div className="flex items-center gap-1 text-sm text-gray-500 mb-2">
                        <MapPin className="w-3 h-3" />
                        {b.address}
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2 text-xs text-gray-600 mb-4">
                      <div>
                        <span className="text-gray-400 block">
                          {t("admin_ops.floors", "Floors")}
                        </span>
                        {b.floors ?? t("common.empty_dash", "-")}
                      </div>
                      <div>
                        <span className="text-gray-400 block">
                          {t("admin_ops.type", "Type")}
                        </span>
                        {b.building_type
                          ? t(
                              `admin_ops.building_types.${b.building_type}`,
                              b.building_type,
                            )
                          : t("common.empty_dash", "-")}
                      </div>
                      <div>
                        <span className="text-gray-400 block">
                          {t("admin_ops.area", "Area")}
                        </span>
                        {b.area_sqft !== null
                          ? t(
                              "admin_ops.area_sqft_value",
                              "{{area}} sq ft",
                              {
                                area: b.area_sqft.toLocaleString(),
                              },
                            )
                          : t("common.empty_dash", "-")}
                      </div>
                    </div>
                    <div className="mt-auto flex gap-2 pt-3 border-t border-gray-100">
                      <button
                        onClick={() =>
                          setDetailItem({ ...b, _type: "building" })
                        }
                        className="flex-1 bg-gray-50 hover:bg-gray-100 text-gray-700 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1"
                        aria-label={t("common.view", "View")}
                      >
                        <Eye className="w-3 h-3" />
                        {t("common.view", "View")}
                      </button>
                      <button
                        onClick={() => setEditBuilding(b)}
                        className="bg-gray-50 hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 py-2 px-3 rounded-xl text-xs"
                        aria-label={t("common.edit", "Edit")}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() =>
                          setDeleteTarget({ id: b.id, type: "building" })
                        }
                        className="bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-600 py-2 px-3 rounded-xl text-xs"
                        aria-label={t("common.delete", "Delete")}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="col-span-full py-12 text-center text-gray-400 border-2 border-dashed border-gray-100 rounded-2xl">
                  {t("admin_ops.no_buildings_found", "No buildings found")}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
            <table className="w-full text-start border-collapse">
              <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                <tr>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("common.name", "Name")}
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                    {t("admin_ops.type", "Type")}
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("admin_ops.capacity", "Capacity")}
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                    {t("admin_ops.location", "Location")}
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("admin_ops.status", "Status")}
                  </th>
                  <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("common.actions", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredFacilities.length > 0 ? (
                  filteredFacilities.map((f) => (
                    <tr key={f.id} className="hover:bg-gray-50/50">
                      <td className="py-3 px-4 font-medium text-gray-900 text-sm">
                        {f.name}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell">
                        {f.type
                          ? t(`admin_ops.space_types.${f.type}`, f.type)
                          : t("common.empty_dash", "-")}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 font-medium">
                        {f.capacity ?? t("common.empty_dash", "-")}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500 hidden lg:table-cell">
                        {f.location || t("common.empty_dash", "-")}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[f.status] || "bg-gray-50 text-gray-600 border-gray-200"}`}
                        >
                          {t(
                            `admin_ops.space_status.${f.status}`,
                            formatStatus(f.status),
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex gap-1">
                          <button
                            onClick={() =>
                              setDetailItem({ ...f, _type: "space" })
                            }
                            className="p-1.5 hover:bg-gray-100 rounded-lg"
                            aria-label={t("common.view", "View")}
                          >
                            <Eye className="w-4 h-4 text-gray-500" />
                          </button>
                          <button
                            onClick={() => setEditSpace(f)}
                            className="p-1.5 hover:bg-indigo-50 rounded-lg"
                            aria-label={t("common.edit", "Edit")}
                          >
                            <Pencil className="w-4 h-4 text-indigo-500" />
                          </button>
                          <button
                            onClick={() =>
                              setDeleteTarget({ id: f.id, type: "space" })
                            }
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
                      {t("admin_ops.no_spaces_found", "No spaces found")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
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
                <h2 className="text-lg font-bold">
                  {detailItem._type === "building"
                    ? t("admin_ops.building_details", "Building Details")
                    : t("admin_ops.space_details", "Space Details")}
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
            </div>
            <div className="p-6 space-y-4">
              {detailItem._type === "building" ? (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.code", "Code")}
                    </span>
                    <span className="font-medium">
                      {detailItem.code || t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.type", "Type")}
                    </span>
                    <span className="font-medium">
                      {detailItem.building_type
                        ? t(
                            `admin_ops.building_types.${detailItem.building_type}`,
                            detailItem.building_type,
                          )
                        : t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.floors", "Floors")}
                    </span>
                    <span className="font-medium">
                      {detailItem.floors ?? t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.area", "Area")}
                    </span>
                    <span className="font-medium">
                      {detailItem.area_sqft !== null
                        ? t(
                            "admin_ops.area_sqft_value",
                            "{{area}} sq ft",
                            {
                              area: detailItem.area_sqft.toLocaleString(),
                            },
                          )
                        : t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.year_built", "Year Built")}
                    </span>
                    <span className="font-medium">
                      {detailItem.year_built ?? t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.status", "Status")}
                    </span>
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                    >
                      {t(
                        `admin_ops.building_status.${detailItem.status}`,
                        formatStatus(detailItem.status),
                      )}
                    </span>
                  </div>
                  {detailItem.address && (
                    <div className="col-span-2">
                      <span className="text-gray-400 text-xs uppercase block mb-1">
                        {t("admin_ops.address", "Address")}
                      </span>
                      <span className="font-medium">{detailItem.address}</span>
                    </div>
                  )}
                  {detailItem.description && (
                    <div className="col-span-2">
                      <span className="text-gray-400 text-xs uppercase block mb-1">
                        {t("admin_ops.description", "Description")}
                      </span>
                      <p className="text-gray-700 bg-gray-50 p-3 rounded-xl">
                        {detailItem.description}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.type", "Type")}
                    </span>
                    <span className="font-medium">
                      {detailItem.type
                        ? t(`admin_ops.space_types.${detailItem.type}`, detailItem.type)
                        : t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.capacity", "Capacity")}
                    </span>
                    <span className="font-medium">
                      {detailItem.capacity ?? t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.location", "Location")}
                    </span>
                    <span className="font-medium">
                      {detailItem.location || t("common.empty_dash", "-")}
                    </span>
                  </div>
                  <div>
                    <span className="text-gray-400 text-xs uppercase block mb-1">
                      {t("admin_ops.status", "Status")}
                    </span>
                    <span
                      className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                    >
                      {t(
                        `admin_ops.space_status.${detailItem.status}`,
                        formatStatus(detailItem.status),
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {(showAddBuilding || editBuilding) && (
        <AddBuildingModal
          isOpen={showAddBuilding || !!editBuilding}
          building={editBuilding}
          onClose={() => {
            setShowAddBuilding(false);
            setEditBuilding(null);
          }}
        />
      )}
      {(showAddSpace || editSpace) && (
        <AddSpaceModal
          isOpen={showAddSpace || !!editSpace}
          facility={editSpace}
          onClose={() => {
            setShowAddSpace(false);
            setEditSpace(null);
          }}
        />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("common.delete", "Delete")}
        message={t(
          "admin_ops.delete_physical_ops_confirm",
          "Are you sure? This action cannot be undone.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteBuilding.isPending || deleteFacility.isPending}
      />
    </motion.div>
  );
}
