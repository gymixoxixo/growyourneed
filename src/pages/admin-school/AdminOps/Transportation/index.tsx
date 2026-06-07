import { isAxiosError } from "axios";
import {
  AlertTriangle,
  Bus,
  Eye,
  Hash,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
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
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useDeleteTransportation,
  useCreateTransportationAssignment,
  useDeleteTransportationAssignment,
  useTransportationAssignments,
  useTransportation,
  useUpdateTransportationAssignment,
  useUpdateTransportationLocation,
} from "../../../../hooks/admin-school/useAdminOps";
import { useStudents } from "../../../../hooks/admin-school/useStudents";
import type {
  Transportation as TransportationRoute,
  TransportationAssignment,
  TransportationAssignmentStatus,
  TransportationFilters,
  TransportationStatus,
} from "../../../../types";
import AddRouteModal from "./AddRouteModal";

const STATUS_STYLES: Record<TransportationStatus, { badge: string; dot: string }> = {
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

const FILTER_TABS: Array<{
  key: "all" | TransportationStatus;
  labelKey: string;
  fallback: string;
}> = [
  { key: "all", labelKey: "common.all", fallback: "All" },
  { key: "active", labelKey: "common.status_active", fallback: "Active" },
  { key: "inactive", labelKey: "common.status_inactive", fallback: "Inactive" },
  {
    key: "maintenance",
    labelKey: "common.status_maintenance",
    fallback: "Maintenance",
  },
];

const ASSIGNMENT_STATUS_OPTIONS: Array<{
  value: TransportationAssignmentStatus;
  labelKey: string;
  fallback: string;
}> = [
  { value: "active", labelKey: "common.status_active", fallback: "Active" },
  { value: "paused", labelKey: "common.status_paused", fallback: "Paused" },
  { value: "inactive", labelKey: "common.status_inactive", fallback: "Inactive" },
];

const ASSIGNMENT_STATUS_STYLES: Record<TransportationAssignmentStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  paused: "bg-amber-50 text-amber-700 border-amber-200",
  inactive: "bg-gray-100 text-gray-600 border-gray-200",
};

function readErrorMessage(error: Error, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message || fallback;
}

function isTransportationAssignmentStatus(
  value: string,
): value is TransportationAssignmentStatus {
  return ASSIGNMENT_STATUS_OPTIONS.some((option) => option.value === value);
}

const initialAssignmentDraft = {
  studentId: "",
  pickupStop: "",
  dropoffStop: "",
  pickupTime: "",
  dropoffTime: "",
  status: "active" as TransportationAssignmentStatus,
};

export default function Transportation() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<"all" | TransportationStatus>("all");
  const activeRouteFilters = useMemo<TransportationFilters>(() => {
    if (activeTab === "all") {
      return {};
    }
    return { status: activeTab };
  }, [activeTab]);
  const {
    data: allRoutes,
    isError: allRoutesError,
    isFetching: allRoutesFetching,
    isLoading: allRoutesLoading,
    refetch: refetchAllRoutes,
  } = useTransportation();
  const {
    data: routes,
    isError: routesError,
    isFetching: routesFetching,
    isLoading: routesLoading,
    refetch: refetchRoutes,
  } = useTransportation(activeRouteFilters);
  const {
    data: students = [],
    isError: studentsError,
    isFetching: studentsFetching,
    refetch: refetchStudents,
  } = useStudents();
  const {
    data: assignments = [],
    isError: assignmentsError,
    isFetching: assignmentsFetching,
    refetch: refetchAssignments,
  } = useTransportationAssignments();
  const deleteRoute = useDeleteTransportation();
  const updateLocation = useUpdateTransportationLocation();
  const createAssignment = useCreateTransportationAssignment();
  const updateAssignment = useUpdateTransportationAssignment();
  const deleteAssignment = useDeleteTransportationAssignment();

  const [search, setSearch] = useState("");
  const [showRouteForm, setShowRouteForm] = useState(false);
  const [routeFormTarget, setRouteFormTarget] =
    useState<TransportationRoute | null>(null);
  const [detailItem, setDetailItem] = useState<TransportationRoute | null>(
    null,
  );
  const [locationDraft, setLocationDraft] = useState({
    latitude: "",
    longitude: "",
    accuracy: "",
    source: "",
  });
  const [assignmentDraft, setAssignmentDraft] = useState(initialAssignmentDraft);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] =
    useState<TransportationRoute | null>(null);
  const [assignmentDeleteTarget, setAssignmentDeleteTarget] =
    useState<TransportationAssignment | null>(null);

  const filtered = (routes ?? []).filter((r) => {
    const matchSearch =
      !search ||
      r.route_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.driver_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.driver_phone?.toLowerCase().includes(search.toLowerCase()) ||
      r.vehicle_number?.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: allRoutes?.length ?? 0,
      active: allRoutes?.filter((r) => r.status === "active").length ?? 0,
      inactive: allRoutes?.filter((r) => r.status === "inactive").length ?? 0,
      maintenance:
        allRoutes?.filter((r) => r.status === "maintenance").length ?? 0,
      totalCapacity:
        allRoutes?.reduce((sum, route) => sum + (route.capacity ?? 0), 0) ?? 0,
    }),
    [allRoutes],
  );
  const summaryItems = [
    {
      key: "total",
      label: t("admin_ops.total_routes", "Total Routes"),
      value: stats.total,
      icon: Bus,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("admin_ops.active_routes", "Active Routes"),
      value: stats.active,
      meta: t("admin_ops.active_routes_percent", "{{percent}}% active", {
        percent:
          stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0,
      }),
      icon: MapPin,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "maintenance",
      label: t("admin_ops.in_maintenance", "In Maintenance"),
      value: stats.maintenance,
      icon: Wrench,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "capacity",
      label: t("admin_ops.total_capacity", "Total Capacity"),
      value: stats.totalCapacity.toLocaleString(),
      meta: t("admin_ops.seats", "Seats"),
      icon: Users,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ] as const;

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRoute.mutateAsync(deleteTarget.id);
      if (detailItem?.id === deleteTarget.id) {
        closeDetails();
      }
      toast.success(t("admin_ops.route_deleted", "Route deleted"));
      setDeleteTarget(null);
    } catch (error) {
      const fallback = t("admin_ops.route_delete_failed", "Failed to delete route");
      toast.error(
        error instanceof Error ? readErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const resetAssignmentDraft = () => {
    setAssignmentDraft({ ...initialAssignmentDraft });
    setEditingAssignmentId(null);
  };

  const closeDetails = () => {
    setDetailItem(null);
    resetAssignmentDraft();
  };

  const openDetails = (route: TransportationRoute) => {
    setDetailItem(route);
    resetAssignmentDraft();
    setLocationDraft({
      latitude: route.current_latitude?.toString() ?? "",
      longitude: route.current_longitude?.toString() ?? "",
      accuracy: route.location_accuracy_meters?.toString() ?? "",
      source: route.location_source ?? "",
    });
  };

  const openCreateRoute = () => {
    setRouteFormTarget(null);
    setShowRouteForm(true);
  };

  const openEditRoute = (route: TransportationRoute) => {
    setRouteFormTarget(route);
    setShowRouteForm(true);
  };

  const handleRouteSaved = (route: TransportationRoute) => {
    if (detailItem?.id === route.id) {
      setDetailItem(route);
      setLocationDraft({
        latitude: route.current_latitude?.toString() ?? "",
        longitude: route.current_longitude?.toString() ?? "",
        accuracy: route.location_accuracy_meters?.toString() ?? "",
        source: route.location_source ?? "",
      });
    }
  };

  const handleLocationSave = async () => {
    if (!detailItem) return;
    const latitude = Number(locationDraft.latitude);
    const longitude = Number(locationDraft.longitude);
    const accuracy = locationDraft.accuracy.trim()
      ? Number(locationDraft.accuracy)
      : undefined;

    if (Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
      toast.error(
        t("admin_ops.latitude_range_error", "Latitude must be between -90 and 90"),
      );
      return;
    }
    if (Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
      toast.error(
        t(
          "admin_ops.longitude_range_error",
          "Longitude must be between -180 and 180",
        ),
      );
      return;
    }
    if (accuracy !== undefined && (Number.isNaN(accuracy) || accuracy < 0)) {
      toast.error(
        t(
          "admin_ops.accuracy_positive_error",
          "Accuracy must be a positive number",
        ),
      );
      return;
    }

    try {
      const updated = await updateLocation.mutateAsync({
        id: detailItem.id,
        current_latitude: latitude,
        current_longitude: longitude,
        location_accuracy_meters: accuracy,
        location_source: locationDraft.source.trim() || "manual",
      });
      setDetailItem(updated);
      toast.success(t("admin_ops.live_location_updated", "Live location updated"));
    } catch (error) {
      const fallback = t(
        "admin_ops.live_location_update_failed",
        "Failed to update live location",
      );
      toast.error(
        error instanceof Error ? readErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const startAssignmentEdit = (assignment: TransportationAssignment) => {
    setEditingAssignmentId(assignment.assignment_id);
    setAssignmentDraft({
      studentId: assignment.student_id,
      pickupStop: assignment.pickup_stop ?? "",
      dropoffStop: assignment.dropoff_stop ?? "",
      pickupTime: assignment.pickup_time ?? "",
      dropoffTime: assignment.dropoff_time ?? "",
      status: assignment.assignment_status,
    });
  };

  const handleAssignmentDelete = async () => {
    if (!assignmentDeleteTarget) return;
    try {
      await deleteAssignment.mutateAsync(assignmentDeleteTarget.assignment_id);
      if (editingAssignmentId === assignmentDeleteTarget.assignment_id) {
        resetAssignmentDraft();
      }
      setAssignmentDeleteTarget(null);
      toast.success(
        t("admin_ops.transport_assignment_removed", "Transport assignment removed"),
      );
    } catch (error) {
      const fallback = t(
        "admin_ops.transport_assignment_remove_failed",
        "Could not remove transport assignment",
      );
      toast.error(
        error instanceof Error ? readErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleAssignmentSave = async () => {
    if (!detailItem) return;
    if (studentsError || assignmentsError) {
      toast.error(
        t(
          "admin_ops.transport_dependency_load_failed",
          "Student and assignment data must load before saving.",
        ),
      );
      return;
    }
    if (!assignmentDraft.studentId) {
      toast.error(t("admin_ops.student_required", "Student is required"));
      return;
    }

    try {
      const assignmentPayload = {
        student_id: assignmentDraft.studentId,
        transport_id: detailItem.id,
        pickup_stop: assignmentDraft.pickupStop.trim(),
        dropoff_stop: assignmentDraft.dropoffStop.trim(),
        pickup_time: assignmentDraft.pickupTime.trim(),
        dropoff_time: assignmentDraft.dropoffTime.trim(),
        status: assignmentDraft.status,
      };

      if (editingAssignmentId) {
        await updateAssignment.mutateAsync({
          assignment_id: editingAssignmentId,
          ...assignmentPayload,
        });
      } else {
        await createAssignment.mutateAsync(assignmentPayload);
      }

      resetAssignmentDraft();
      toast.success(
        t("admin_ops.transport_assignment_saved", "Transport assignment saved"),
      );
    } catch (error) {
      const fallback = t(
        "admin_ops.transport_assignment_failed",
        "Could not save transport assignment",
      );
      toast.error(
        error instanceof Error ? readErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const isRouteLoading =
    routesLoading || (allRoutesLoading && !allRoutes);
  const isRouteError = routesError || allRoutesError;
  const isRouteFetching = routesFetching || allRoutesFetching;
  const refetchRouteData = async () => {
    await Promise.all([refetchRoutes(), refetchAllRoutes()]);
  };

  if (isRouteLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isRouteError) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-2xl border border-amber-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="text-base font-black text-gray-950">
            {t("admin_ops.transport_routes_unavailable", "Routes unavailable")}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-gray-500">
            {t(
              "admin_ops.transport_routes_load_failed",
              "Transportation routes could not be loaded right now.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetchRouteData()}
            disabled={isRouteFetching}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-amber-600 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRouteFetching ? "animate-spin" : ""}`}
            />
            {t("common.retry", "Retry")}
          </button>
        </div>
      </div>
    );
  }

  const routeAssignments = detailItem
    ? assignments.filter((assignment) => assignment.transport_id === detailItem.id)
    : [];
  const assignedStudentIds = new Set(
    assignments.map((assignment) => assignment.student_id),
  );
  const assignableStudents = students.filter(
    (student) =>
      !assignedStudentIds.has(student.id) ||
      student.id === assignmentDraft.studentId,
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 lg:gap-4 overflow-y-auto lg:overflow-hidden px-1 sm:px-2 md:px-4 lg:px-5 pb-6 lg:pb-0"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />


      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-gray-100/80 flex flex-col min-h-0 overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 lg:p-5 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {t("admin_ops.transportation", "Transportation Routes")}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {t(
                "admin_ops.transportation_subtitle",
                "Manage all bus routes, drivers, and vehicle assignments",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateRoute}
            className="bg-linear-to-r from-indigo-600 to-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:from-indigo-700 hover:to-indigo-800 flex items-center gap-2 cursor-pointer shrink-0 shadow-sm shadow-indigo-500/25 hover:shadow-md hover:shadow-indigo-500/30 transition-all duration-300"
          >
            <Plus className="w-4 h-4" />
            {t("admin_ops.add_route", "Add Route")}
          </button>
        </div>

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
                {t(tab.labelKey, tab.fallback)}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t(
                "admin_ops.search_transport_routes",
                "Search routes, drivers, vehicles...",
              )}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-300 focus:bg-white transition-all"
            />
          </div>
          <div className="text-xs text-gray-400 font-medium shrink-0">
            {t("admin_ops.route_count", "{{count}} route(s)", {
              count: filtered.length,
            })}
          </div>
        </div>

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
                          {r.vehicle_number ||
                            t(
                              "admin_ops.no_vehicle_assigned",
                              "No vehicle assigned",
                            )}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border ${STATUS_STYLES[r.status]?.badge ?? STATUS_STYLES.inactive.badge}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${STATUS_STYLES[r.status]?.dot ?? STATUS_STYLES.inactive.dot}`}
                      />
                      {t(`common.status_${r.status}`, r.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-4 flex-1">
                    <div className="flex items-center gap-2 p-2 bg-gray-50/80 rounded-lg">
                      <User className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs text-gray-600 truncate">
                        {r.driver_name || t("admin_ops.no_driver", "No driver")}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 p-2 bg-gray-50/80 rounded-lg">
                      <Users className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-xs text-gray-600">
                        {t("admin_ops.seat_count", "{{count}} seats", {
                          count: r.capacity ?? 0,
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-gray-100/80">
                    <button
                      type="button"
                      onClick={() => openDetails(r)}
                      className="flex-1 bg-gray-50 hover:bg-indigo-50 text-gray-600 hover:text-indigo-700 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {t("admin_ops.view_details", "View Details")}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditRoute(r)}
                      className="bg-gray-50 hover:bg-indigo-50 text-gray-400 hover:text-indigo-600 py-2 px-3 rounded-xl text-xs transition-colors"
                      aria-label={t("admin_ops.edit_route_named", "Edit {{route}}", {
                        route: r.route_name,
                      })}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(r)}
                      className="bg-gray-50 hover:bg-red-50 text-gray-400 hover:text-red-600 py-2 px-3 rounded-xl text-xs transition-colors"
                      aria-label={t(
                        "admin_ops.delete_route_named",
                        "Delete {{route}}",
                        { route: r.route_name },
                      )}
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
              <p className="text-sm font-medium">
                {t("admin_ops.no_routes_found", "No routes found")}
              </p>
              <p className="text-xs mt-1">
                {search
                  ? t(
                      "admin_ops.try_different_route_search",
                      "Try a different search term",
                    )
                  : t(
                      "admin_ops.add_first_route",
                      "Add your first route to get started",
                    )}
              </p>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex justify-end"
            onClick={closeDetails}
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
                    {t("admin_ops.route_details", "Route Details")}
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditRoute(detailItem)}
                      className="p-2 hover:bg-white/10 rounded-xl transition-colors"
                      aria-label={t("admin_ops.edit_route", "Edit Route")}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={closeDetails}
                      className="p-2 hover:bg-white/10 rounded-xl transition-colors"
                      aria-label={t("common.close", "Close")}
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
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
                      {t(`common.status_${detailItem.status}`, detailItem.status)}
                    </span>
                  </div>
                </div>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      {t("admin_ops.driver", "Driver")}
                    </span>
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.driver_name ||
                          t("common.not_assigned", "Not assigned")}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      {t("admin_ops.driver_phone", "Driver Phone")}
                    </span>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.driver_phone ||
                          t("common.not_recorded", "Not recorded")}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      {t("admin_ops.vehicle", "Vehicle")}
                    </span>
                    <div className="flex items-center gap-2">
                      <Hash className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.vehicle_number ||
                          t("common.not_assigned", "Not assigned")}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      {t("admin_ops.capacity", "Capacity")}
                    </span>
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {t("admin_ops.seat_count", "{{count}} seats", {
                          count: detailItem.capacity ?? 0,
                        })}
                      </span>
                    </div>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      {t("common.created", "Created")}
                    </span>
                    <span className="text-sm font-medium text-gray-900">
                      {detailItem.created_at
                        ? new Date(detailItem.created_at).toLocaleDateString()
                        : "-"}
                    </span>
                  </div>
                  <div className="col-span-2 bg-gray-50 rounded-xl p-3.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 block mb-1.5">
                      {t("admin_ops.route_stops", "Route Stops")}
                    </span>
                    <div className="flex items-start gap-2">
                      <MapPin className="mt-0.5 w-4 h-4 text-gray-400" />
                      <span className="text-sm font-medium text-gray-900">
                        {detailItem.stops ||
                          t("common.not_recorded", "Not recorded")}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-emerald-600" />
                      <div>
                        <p className="text-sm font-bold text-gray-900">
                          {t("admin_ops.live_gps_location", "Live GPS location")}
                        </p>
                        <p className="text-xs text-gray-500">
                          {detailItem.location_updated_at
                            ? t(
                                "admin_ops.last_location_update",
                                "Last update {{date}}",
                                {
                                  date: new Date(
                                    detailItem.location_updated_at,
                                  ).toLocaleString(),
                                },
                              )
                            : t(
                                "admin_ops.no_location_update",
                                "No location update has been received yet",
                              )}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs font-semibold text-gray-600">
                      {t("common.latitude", "Latitude")}
                      <input
                        type="number"
                        step="0.000001"
                        value={locationDraft.latitude}
                        onChange={(event) =>
                          setLocationDraft((current) => ({
                            ...current,
                            latitude: event.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">
                      {t("common.longitude", "Longitude")}
                      <input
                        type="number"
                        step="0.000001"
                        value={locationDraft.longitude}
                        onChange={(event) =>
                          setLocationDraft((current) => ({
                            ...current,
                            longitude: event.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">
                      {t("admin_ops.accuracy_meters", "Accuracy meters")}
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        value={locationDraft.accuracy}
                        onChange={(event) =>
                          setLocationDraft((current) => ({
                            ...current,
                            accuracy: event.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                    <label className="text-xs font-semibold text-gray-600">
                      {t("common.source", "Source")}
                      <input
                        value={locationDraft.source}
                        onChange={(event) =>
                          setLocationDraft((current) => ({
                            ...current,
                            source: event.target.value,
                          }))
                        }
                        placeholder={t(
                          "admin_ops.location_source_placeholder",
                          "gps-provider",
                        )}
                        className="mt-1 w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleLocationSave}
                    disabled={updateLocation.isPending}
                    className="mt-3 w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {updateLocation.isPending
                      ? t("common.updating", "Updating...")
                      : t(
                          "admin_ops.update_live_location",
                          "Update live location",
                        )}
                  </button>
                </div>
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-gray-900">
                        {t("admin_ops.student_assignments", "Student assignments")}
                      </p>
                      <p className="text-xs text-gray-500">
                        {t(
                          "admin_ops.student_assignments_hint",
                          "Assign students to this route with real pickup and drop-off details.",
                        )}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-indigo-700">
                      {routeAssignments.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {assignmentsError ? (
                      <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-xs font-semibold text-red-700">
                        <div className="flex items-center justify-between gap-3">
                          <span>
                            {t(
                              "admin_ops.transport_assignments_load_failed",
                              "Transport assignments could not be loaded.",
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => void refetchAssignments()}
                            disabled={assignmentsFetching}
                            className="inline-flex items-center gap-1 text-red-700 underline-offset-2 hover:underline disabled:opacity-60"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${
                                assignmentsFetching ? "animate-spin" : ""
                              }`}
                            />
                            {t("common.retry", "Retry")}
                          </button>
                        </div>
                      </div>
                    ) : routeAssignments.length > 0 ? (
                      routeAssignments.map((assignment) => (
                        <div
                          key={assignment.assignment_id}
                          className={`rounded-xl bg-white p-3 text-sm shadow-sm ${
                            editingAssignmentId === assignment.assignment_id
                              ? "ring-2 ring-indigo-200"
                              : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate font-bold text-gray-900">
                                  {assignment.student_name ??
                                    t("admin_ops.student", "Student")}
                                </p>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ASSIGNMENT_STATUS_STYLES[assignment.assignment_status]}`}
                                >
                                  {t(
                                    `common.status_${assignment.assignment_status}`,
                                    assignment.assignment_status,
                                  )}
                                </span>
                              </div>
                              <p className="text-xs font-semibold text-gray-500">
                                {assignment.pickup_time ||
                                  t("admin_ops.no_pickup_time", "No pickup time")}{" "}
                                /{" "}
                                {assignment.dropoff_time ||
                                  t(
                                    "admin_ops.no_dropoff_time",
                                    "No drop-off time",
                                  )}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startAssignmentEdit(assignment)}
                                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-600 transition hover:bg-indigo-100"
                              >
                                <Pencil className="h-3 w-3" />
                                {t("common.edit", "Edit")}
                              </button>
                              <button
                                type="button"
                                onClick={() => setAssignmentDeleteTarget(assignment)}
                                disabled={deleteAssignment.isPending}
                                className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-60"
                              >
                                {t("common.remove", "Remove")}
                              </button>
                            </div>
                          </div>
                          {(assignment.pickup_stop || assignment.dropoff_stop) && (
                            <p className="mt-2 text-xs font-semibold text-gray-500">
                              {assignment.pickup_stop ||
                                t("common.not_recorded", "Not recorded")}{" "}
                              -{" "}
                              {assignment.dropoff_stop ||
                                t("common.not_recorded", "Not recorded")}
                            </p>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-indigo-200 bg-white/70 p-4 text-center text-xs font-semibold text-gray-500">
                        {t(
                          "admin_ops.no_route_assignments",
                          "No students are assigned to this route yet.",
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 space-y-3 rounded-xl bg-white p-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                        {editingAssignmentId
                          ? t(
                              "admin_ops.edit_route_assignment",
                              "Edit assignment",
                            )
                          : t(
                              "admin_ops.new_route_assignment",
                              "New assignment",
                            )}
                      </p>
                      {editingAssignmentId && (
                        <button
                          type="button"
                          onClick={resetAssignmentDraft}
                          className="text-xs font-bold text-indigo-600 transition hover:text-indigo-700"
                        >
                          {t("common.cancel", "Cancel")}
                        </button>
                      )}
                    </div>
                    <label className="block text-xs font-semibold text-gray-600">
                      {t("admin_ops.student", "Student")}
                      <select
                        value={assignmentDraft.studentId}
                        onChange={(event) =>
                          setAssignmentDraft((current) => ({
                            ...current,
                            studentId: event.target.value,
                          }))
                        }
                        disabled={studentsFetching || studentsError}
                        className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
                      >
                        <option value="">
                          {studentsFetching
                            ? t("common.loading", "Loading...")
                            : t("admin_ops.select_student", "Select student")}
                        </option>
                        {assignableStudents.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    {studentsError ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                        <span>
                          {t(
                            "admin_ops.students_load_failed",
                            "Students could not be loaded.",
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => void refetchStudents()}
                          disabled={studentsFetching}
                          className="inline-flex items-center gap-1 text-red-700 underline-offset-2 hover:underline disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              studentsFetching ? "animate-spin" : ""
                            }`}
                          />
                          {t("common.retry", "Retry")}
                        </button>
                      </div>
                    ) : !studentsFetching && assignableStudents.length === 0 ? (
                      <p className="text-xs font-semibold text-amber-600">
                        {t(
                          "admin_ops.no_assignable_students",
                          "Every current student already has a transport assignment.",
                        )}
                      </p>
                    ) : null}
                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-xs font-semibold text-gray-600">
                        {t("admin_ops.pickup_stop", "Pickup stop")}
                        <input
                          value={assignmentDraft.pickupStop}
                          onChange={(event) =>
                            setAssignmentDraft((current) => ({
                              ...current,
                              pickupStop: event.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                        />
                      </label>
                      <label className="text-xs font-semibold text-gray-600">
                        {t("admin_ops.dropoff_stop", "Drop-off stop")}
                        <input
                          value={assignmentDraft.dropoffStop}
                          onChange={(event) =>
                            setAssignmentDraft((current) => ({
                              ...current,
                              dropoffStop: event.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                        />
                      </label>
                      <label className="text-xs font-semibold text-gray-600">
                        {t("admin_ops.pickup_time", "Pickup time")}
                        <input
                          value={assignmentDraft.pickupTime}
                          onChange={(event) =>
                            setAssignmentDraft((current) => ({
                              ...current,
                              pickupTime: event.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                        />
                      </label>
                      <label className="text-xs font-semibold text-gray-600">
                        {t("admin_ops.dropoff_time", "Drop-off time")}
                        <input
                          value={assignmentDraft.dropoffTime}
                          onChange={(event) =>
                            setAssignmentDraft((current) => ({
                              ...current,
                              dropoffTime: event.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                        />
                      </label>
                    </div>
                    <label className="block text-xs font-semibold text-gray-600">
                      {t("common.status", "Status")}
                      <select
                        value={assignmentDraft.status}
                        onChange={(event) => {
                          const nextStatus = event.target.value;
                          if (!isTransportationAssignmentStatus(nextStatus)) {
                            return;
                          }
                          setAssignmentDraft((current) => ({
                            ...current,
                            status: nextStatus,
                          }));
                        }}
                        className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
                      >
                        {ASSIGNMENT_STATUS_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {t(option.labelKey, option.fallback)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={handleAssignmentSave}
                      disabled={
                        createAssignment.isPending ||
                        updateAssignment.isPending ||
                        studentsError ||
                        assignmentsError
                      }
                      className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                    >
                      {createAssignment.isPending || updateAssignment.isPending
                        ? t("common.saving", "Saving...")
                        : editingAssignmentId
                          ? t(
                              "admin_ops.update_route_assignment",
                              "Update assignment",
                            )
                          : t(
                              "admin_ops.assign_student_to_route",
                              "Assign student to route",
                            )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showRouteForm && (
        <AddRouteModal
          isOpen={showRouteForm}
          route={routeFormTarget}
          onSaved={handleRouteSaved}
          onClose={() => {
            setShowRouteForm(false);
            setRouteFormTarget(null);
          }}
        />
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("admin_ops.delete_route", "Delete Route")}
        message={t(
          "admin_ops.delete_route_message",
          "Delete {{route}}? This cannot be undone.",
          { route: deleteTarget?.route_name ?? t("admin_ops.route", "Route") },
        )}
        confirmLabel={t("common.delete", "Delete")}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteRoute.isPending}
      />
      <ConfirmModal
        isOpen={!!assignmentDeleteTarget}
        title={t(
          "admin_ops.remove_transport_assignment",
          "Remove transport assignment",
        )}
        message={t(
          "admin_ops.remove_transport_assignment_message",
          "Remove {{student}} from this route?",
          {
            student:
              assignmentDeleteTarget?.student_name ??
              t("admin_ops.student", "Student"),
          },
        )}
        confirmLabel={t("common.remove", "Remove")}
        onConfirm={handleAssignmentDelete}
        onCancel={() => setAssignmentDeleteTarget(null)}
        loading={deleteAssignment.isPending}
      />
    </motion.div>
  );
}
