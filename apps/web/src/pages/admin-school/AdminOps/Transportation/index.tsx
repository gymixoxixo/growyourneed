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
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateTransportationAssignment,
  useDeleteTransportation,
  useDeleteTransportationAssignment,
  useTransportation,
  useTransportationAssignments,
  useUpdateTransportationAssignment,
  useUpdateTransportationLocation,
} from "../../../../hooks/admin-school/useAdminOps";
import { useStudents } from "../../../../hooks/admin-school/useStudents";
import type {
  Student,
  TransportationAssignment,
  TransportationAssignmentStatus,
  TransportationFilters,
  Transportation as TransportationRoute,
  TransportationStatus,
} from "../../../../types";
import AddRouteModal from "./AddRouteModal";

type TransportationTab = "all" | TransportationStatus;

interface LocationDraft {
  latitude: string;
  longitude: string;
  accuracy: string;
  source: string;
}

interface AssignmentDraft {
  studentId: string;
  pickupStop: string;
  dropoffStop: string;
  pickupTime: string;
  dropoffTime: string;
  status: TransportationAssignmentStatus;
}

interface TransportationStats {
  total: number;
  active: number;
  inactive: number;
  maintenance: number;
  totalCapacity: number;
}

interface ParsedLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
  source: string;
}

interface ValidationFailure {
  translationKey: string;
  fallback: string;
}

type LocationValidationResult =
  | { status: "valid"; payload: ParsedLocation }
  | { status: "invalid"; error: ValidationFailure };

interface TransportationController {
  activeTab: TransportationTab;
  assignmentDeleteTarget: TransportationAssignment | null;
  assignmentDraft: AssignmentDraft;
  assignmentsError: boolean;
  assignmentsFetching: boolean;
  assignableStudents: Student[];
  closeDetails: () => void;
  closeRouteForm: () => void;
  confirmAssignmentDelete: () => Promise<void>;
  confirmRouteDelete: () => Promise<void>;
  createAssignmentPending: boolean;
  deleteAssignmentPending: boolean;
  deleteRoutePending: boolean;
  deleteTarget: TransportationRoute | null;
  detailItem: TransportationRoute | null;
  editingAssignmentId: string | null;
  filteredRoutes: TransportationRoute[];
  isRouteError: boolean;
  isRouteFetching: boolean;
  isRouteLoading: boolean;
  locationDraft: LocationDraft;
  openCreateRoute: () => void;
  openDetails: (route: TransportationRoute) => void;
  openEditRoute: (route: TransportationRoute) => void;
  resetAssignmentDraft: () => void;
  retryAssignments: () => Promise<void>;
  retryRouteData: () => Promise<void>;
  retryStudents: () => Promise<void>;
  routeAssignments: TransportationAssignment[];
  routeFormTarget: TransportationRoute | null;
  saveAssignment: () => Promise<void>;
  saveLocation: () => Promise<void>;
  search: string;
  setActiveTab: Dispatch<SetStateAction<TransportationTab>>;
  setAssignmentDeleteTarget: Dispatch<SetStateAction<TransportationAssignment | null>>;
  setAssignmentDraft: Dispatch<SetStateAction<AssignmentDraft>>;
  setDeleteTarget: Dispatch<SetStateAction<TransportationRoute | null>>;
  setLocationDraft: Dispatch<SetStateAction<LocationDraft>>;
  setSearch: Dispatch<SetStateAction<string>>;
  showRouteForm: boolean;
  startAssignmentEdit: (assignment: TransportationAssignment) => void;
  stats: TransportationStats;
  studentsError: boolean;
  studentsFetching: boolean;
  updateAssignmentPending: boolean;
  updateLocationPending: boolean;
  updateRouteAfterSave: (route: TransportationRoute) => void;
}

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
  key: TransportationTab;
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

const initialAssignmentDraft: AssignmentDraft = {
  studentId: "",
  pickupStop: "",
  dropoffStop: "",
  pickupTime: "",
  dropoffTime: "",
  status: "active",
};

const emptyLocationDraft: LocationDraft = {
  latitude: "",
  longitude: "",
  accuracy: "",
  source: "",
};

const emptyRoutes: TransportationRoute[] = [];
const emptyStudents: Student[] = [];
const emptyAssignments: TransportationAssignment[] = [];

const locationFieldIds = {
  latitude: "transport-location-latitude",
  longitude: "transport-location-longitude",
  accuracy: "transport-location-accuracy",
  source: "transport-location-source",
};

const assignmentFieldIds = {
  student: "transport-assignment-student",
  pickupStop: "transport-assignment-pickup-stop",
  dropoffStop: "transport-assignment-dropoff-stop",
  pickupTime: "transport-assignment-pickup-time",
  dropoffTime: "transport-assignment-dropoff-time",
  status: "transport-assignment-status",
};

function readErrorMessage(error: Error, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message || fallback;
}

function isTransportationAssignmentStatus(value: string): value is TransportationAssignmentStatus {
  return ASSIGNMENT_STATUS_OPTIONS.some((option) => option.value === value);
}

function routeToLocationDraft(route: TransportationRoute): LocationDraft {
  return {
    latitude: route.current_latitude?.toString() ?? "",
    longitude: route.current_longitude?.toString() ?? "",
    accuracy: route.location_accuracy_meters?.toString() ?? "",
    source: route.location_source ?? "",
  };
}

function routeMatchesSearch(route: TransportationRoute, query: string) {
  if (!query) {
    return true;
  }

  const searchableValues = [
    route.route_name,
    route.driver_name,
    route.driver_phone,
    route.vehicle_number,
  ];

  return searchableValues.some((value) => value?.toLowerCase().includes(query));
}

function filterRoutes(routes: TransportationRoute[], search: string) {
  const query = search.trim().toLowerCase();
  return routes.filter((route) => routeMatchesSearch(route, query));
}

function getTransportationStats(routes: TransportationRoute[] | undefined): TransportationStats {
  const safeRoutes = routes ?? [];

  return {
    total: safeRoutes.length,
    active: safeRoutes.filter((route) => route.status === "active").length,
    inactive: safeRoutes.filter((route) => route.status === "inactive").length,
    maintenance: safeRoutes.filter((route) => route.status === "maintenance").length,
    totalCapacity: safeRoutes.reduce((sum, route) => sum + (route.capacity ?? 0), 0),
  };
}

function getActiveRouteFilters(activeTab: TransportationTab): TransportationFilters {
  if (activeTab === "all") {
    return {};
  }

  return { status: activeTab };
}

function parseLocationDraft(draft: LocationDraft): LocationValidationResult {
  const latitude = Number(draft.latitude);
  const longitude = Number(draft.longitude);
  const accuracy = draft.accuracy.trim() ? Number(draft.accuracy) : undefined;
  const coordinateError = getCoordinateError(latitude, longitude);

  if (coordinateError) {
    return { status: "invalid", error: coordinateError };
  }

  if (accuracy !== undefined && (Number.isNaN(accuracy) || accuracy < 0)) {
    return {
      status: "invalid",
      error: {
        translationKey: "admin_ops.accuracy_positive_error",
        fallback: "Accuracy must be a positive number",
      },
    };
  }

  return {
    status: "valid",
    payload: {
      latitude,
      longitude,
      accuracy,
      source: draft.source.trim() || "manual",
    },
  };
}

function getCoordinateError(latitude: number, longitude: number): ValidationFailure | null {
  if (Number.isNaN(latitude) || latitude < -90 || latitude > 90) {
    return {
      translationKey: "admin_ops.latitude_range_error",
      fallback: "Latitude must be between -90 and 90",
    };
  }

  if (Number.isNaN(longitude) || longitude < -180 || longitude > 180) {
    return {
      translationKey: "admin_ops.longitude_range_error",
      fallback: "Longitude must be between -180 and 180",
    };
  }

  return null;
}

function getAssignmentValidationError(
  hasStudentsError: boolean,
  hasAssignmentsError: boolean,
  draft: AssignmentDraft,
): ValidationFailure | null {
  if (hasStudentsError || hasAssignmentsError) {
    return {
      translationKey: "admin_ops.transport_dependency_load_failed",
      fallback: "Student and assignment data must load before saving.",
    };
  }

  if (!draft.studentId) {
    return {
      translationKey: "admin_ops.student_required",
      fallback: "Student is required",
    };
  }

  return null;
}

function showMutationError(error: unknown, fallback: string) {
  toast.error(error instanceof Error ? readErrorMessage(error, fallback) : fallback);
}

function getRouteAssignments(
  assignments: TransportationAssignment[],
  route: TransportationRoute | null,
) {
  if (!route) {
    return [];
  }

  return assignments.filter((assignment) => assignment.transport_id === route.id);
}

function getAssignableStudents(
  students: Student[],
  assignments: TransportationAssignment[],
  selectedStudentId: string,
) {
  const assignedStudentIds = new Set(assignments.map((assignment) => assignment.student_id));
  return students.filter(
    (student) => !assignedStudentIds.has(student.id) || student.id === selectedStudentId,
  );
}

function useTransportationQueryModel(activeTab: TransportationTab) {
  const activeRouteFilters = useMemo(() => getActiveRouteFilters(activeTab), [activeTab]);
  const allRouteQuery = useTransportation();
  const routeQuery = useTransportation(activeRouteFilters);
  const studentQuery = useStudents();
  const assignmentQuery = useTransportationAssignments();

  return {
    allRoutes: allRouteQuery.data,
    assignments: assignmentQuery.data ?? emptyAssignments,
    controllerFields: {
      assignmentsError: assignmentQuery.isError,
      assignmentsFetching: assignmentQuery.isFetching,
      isRouteError: routeQuery.isError || allRouteQuery.isError,
      isRouteFetching: routeQuery.isFetching || allRouteQuery.isFetching,
      isRouteLoading: routeQuery.isLoading || (allRouteQuery.isLoading && !allRouteQuery.data),
      studentsError: studentQuery.isError,
      studentsFetching: studentQuery.isFetching,
    },
    refetchAllRoutes: allRouteQuery.refetch,
    refetchAssignments: assignmentQuery.refetch,
    refetchRoutes: routeQuery.refetch,
    refetchStudents: studentQuery.refetch,
    routes: routeQuery.data ?? emptyRoutes,
    students: studentQuery.data ?? emptyStudents,
  };
}

function useTransportationMutationModel() {
  const deleteRoute = useDeleteTransportation();
  const updateLocation = useUpdateTransportationLocation();
  const createAssignment = useCreateTransportationAssignment();
  const updateAssignment = useUpdateTransportationAssignment();
  const deleteAssignment = useDeleteTransportationAssignment();

  return {
    controllerFields: {
      createAssignmentPending: createAssignment.isPending,
      deleteAssignmentPending: deleteAssignment.isPending,
      deleteRoutePending: deleteRoute.isPending,
      updateAssignmentPending: updateAssignment.isPending,
      updateLocationPending: updateLocation.isPending,
    },
    createAssignment,
    deleteAssignment,
    deleteRoute,
    updateAssignment,
    updateLocation,
  };
}

function useTransportationStateModel() {
  const [search, setSearch] = useState("");
  const [showRouteForm, setShowRouteForm] = useState(false);
  const [routeFormTarget, setRouteFormTarget] = useState<TransportationRoute | null>(null);
  const [detailItem, setDetailItem] = useState<TransportationRoute | null>(null);
  const [locationDraft, setLocationDraft] = useState<LocationDraft>({ ...emptyLocationDraft });
  const [assignmentDraft, setAssignmentDraft] = useState<AssignmentDraft>({
    ...initialAssignmentDraft,
  });
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TransportationRoute | null>(null);
  const [assignmentDeleteTarget, setAssignmentDeleteTarget] =
    useState<TransportationAssignment | null>(null);

  return {
    assignmentDeleteTarget,
    assignmentDraft,
    deleteTarget,
    detailItem,
    editingAssignmentId,
    locationDraft,
    routeFormTarget,
    search,
    setAssignmentDeleteTarget,
    setAssignmentDraft,
    setDeleteTarget,
    setDetailItem,
    setEditingAssignmentId,
    setLocationDraft,
    setRouteFormTarget,
    setSearch,
    setShowRouteForm,
    showRouteForm,
  };
}

type TransportationQueryModel = ReturnType<typeof useTransportationQueryModel>;
type TransportationMutationModel = ReturnType<typeof useTransportationMutationModel>;
type TransportationStateModel = ReturnType<typeof useTransportationStateModel>;

function useTransportationDerivedData(
  queries: TransportationQueryModel,
  state: TransportationStateModel,
) {
  const filteredRoutes = useMemo(
    () => filterRoutes(queries.routes, state.search),
    [queries.routes, state.search],
  );
  const stats = useMemo(() => getTransportationStats(queries.allRoutes), [queries.allRoutes]);
  const routeAssignments = useMemo(
    () => getRouteAssignments(queries.assignments, state.detailItem),
    [queries.assignments, state.detailItem],
  );
  const assignableStudents = useMemo(
    () =>
      getAssignableStudents(queries.students, queries.assignments, state.assignmentDraft.studentId),
    [queries.assignments, queries.students, state.assignmentDraft.studentId],
  );

  return {
    assignableStudents,
    filteredRoutes,
    routeAssignments,
    stats,
  };
}

function useTransportationStateActions(state: TransportationStateModel) {
  const resetAssignmentDraft = () => {
    state.setAssignmentDraft({ ...initialAssignmentDraft });
    state.setEditingAssignmentId(null);
  };

  const closeDetails = () => {
    state.setDetailItem(null);
    resetAssignmentDraft();
  };

  const openDetails = (route: TransportationRoute) => {
    state.setDetailItem(route);
    resetAssignmentDraft();
    state.setLocationDraft(routeToLocationDraft(route));
  };

  const openCreateRoute = () => {
    state.setRouteFormTarget(null);
    state.setShowRouteForm(true);
  };

  const openEditRoute = (route: TransportationRoute) => {
    state.setRouteFormTarget(route);
    state.setShowRouteForm(true);
  };

  const closeRouteForm = () => {
    state.setShowRouteForm(false);
    state.setRouteFormTarget(null);
  };

  const updateRouteAfterSave = (route: TransportationRoute) => {
    if (state.detailItem?.id !== route.id) {
      return;
    }

    state.setDetailItem(route);
    state.setLocationDraft(routeToLocationDraft(route));
  };

  return {
    closeDetails,
    closeRouteForm,
    openCreateRoute,
    openDetails,
    openEditRoute,
    resetAssignmentDraft,
    updateRouteAfterSave,
  };
}

function useTransportationRetryActions(queries: TransportationQueryModel) {
  const retryRouteData = async () => {
    await Promise.all([queries.refetchRoutes(), queries.refetchAllRoutes()]);
  };

  const retryAssignments = async () => {
    await queries.refetchAssignments();
  };

  const retryStudents = async () => {
    await queries.refetchStudents();
  };

  return {
    retryAssignments,
    retryRouteData,
    retryStudents,
  };
}

function useRouteDeleteAction(
  state: TransportationStateModel,
  actions: ReturnType<typeof useTransportationStateActions>,
  mutations: TransportationMutationModel,
) {
  const { t } = useTranslation();

  const confirmRouteDelete = async () => {
    if (!state.deleteTarget) {
      return;
    }

    try {
      await mutations.deleteRoute.mutateAsync(state.deleteTarget.id);
      if (state.detailItem?.id === state.deleteTarget.id) {
        actions.closeDetails();
      }
      toast.success(t("admin_ops.route_deleted", "Route deleted"));
      state.setDeleteTarget(null);
    } catch (error) {
      showMutationError(error, t("admin_ops.route_delete_failed", "Failed to delete route"));
    }
  };

  return confirmRouteDelete;
}

function useLocationSaveAction(
  state: TransportationStateModel,
  mutations: TransportationMutationModel,
) {
  const { t } = useTranslation();

  const saveLocation = async () => {
    if (!state.detailItem) {
      return;
    }

    const parsedLocation = parseLocationDraft(state.locationDraft);
    if (parsedLocation.status === "invalid") {
      toast.error(t(parsedLocation.error.translationKey, parsedLocation.error.fallback));
      return;
    }

    try {
      const updated = await mutations.updateLocation.mutateAsync({
        id: state.detailItem.id,
        current_latitude: parsedLocation.payload.latitude,
        current_longitude: parsedLocation.payload.longitude,
        location_accuracy_meters: parsedLocation.payload.accuracy,
        location_source: parsedLocation.payload.source,
      });
      state.setDetailItem(updated);
      toast.success(t("admin_ops.live_location_updated", "Live location updated"));
    } catch (error) {
      showMutationError(
        error,
        t("admin_ops.live_location_update_failed", "Failed to update live location"),
      );
    }
  };

  return saveLocation;
}

function useAssignmentEditAction(state: TransportationStateModel) {
  const startAssignmentEdit = (assignment: TransportationAssignment) => {
    state.setEditingAssignmentId(assignment.assignment_id);
    state.setAssignmentDraft({
      studentId: assignment.student_id,
      pickupStop: assignment.pickup_stop ?? "",
      dropoffStop: assignment.dropoff_stop ?? "",
      pickupTime: assignment.pickup_time ?? "",
      dropoffTime: assignment.dropoff_time ?? "",
      status: assignment.assignment_status,
    });
  };

  return startAssignmentEdit;
}

function useAssignmentDeleteAction(
  state: TransportationStateModel,
  actions: ReturnType<typeof useTransportationStateActions>,
  mutations: TransportationMutationModel,
) {
  const { t } = useTranslation();

  const confirmAssignmentDelete = async () => {
    if (!state.assignmentDeleteTarget) {
      return;
    }

    try {
      await mutations.deleteAssignment.mutateAsync(state.assignmentDeleteTarget.assignment_id);
      if (state.editingAssignmentId === state.assignmentDeleteTarget.assignment_id) {
        actions.resetAssignmentDraft();
      }
      state.setAssignmentDeleteTarget(null);
      toast.success(t("admin_ops.transport_assignment_removed", "Transport assignment removed"));
    } catch (error) {
      showMutationError(
        error,
        t("admin_ops.transport_assignment_remove_failed", "Could not remove transport assignment"),
      );
    }
  };

  return confirmAssignmentDelete;
}

function useAssignmentSaveAction(
  state: TransportationStateModel,
  queries: TransportationQueryModel,
  actions: ReturnType<typeof useTransportationStateActions>,
  mutations: TransportationMutationModel,
) {
  const { t } = useTranslation();

  const saveAssignment = async () => {
    if (!state.detailItem) {
      return;
    }

    const validationError = getAssignmentValidationError(
      queries.controllerFields.studentsError,
      queries.controllerFields.assignmentsError,
      state.assignmentDraft,
    );
    if (validationError) {
      toast.error(t(validationError.translationKey, validationError.fallback));
      return;
    }

    const assignmentPayload = {
      student_id: state.assignmentDraft.studentId,
      transport_id: state.detailItem.id,
      pickup_stop: state.assignmentDraft.pickupStop.trim(),
      dropoff_stop: state.assignmentDraft.dropoffStop.trim(),
      pickup_time: state.assignmentDraft.pickupTime.trim(),
      dropoff_time: state.assignmentDraft.dropoffTime.trim(),
      status: state.assignmentDraft.status,
    };

    try {
      if (state.editingAssignmentId) {
        await mutations.updateAssignment.mutateAsync({
          assignment_id: state.editingAssignmentId,
          ...assignmentPayload,
        });
      } else {
        await mutations.createAssignment.mutateAsync(assignmentPayload);
      }

      actions.resetAssignmentDraft();
      toast.success(t("admin_ops.transport_assignment_saved", "Transport assignment saved"));
    } catch (error) {
      showMutationError(
        error,
        t("admin_ops.transport_assignment_failed", "Could not save transport assignment"),
      );
    }
  };

  return saveAssignment;
}

function useTransportationController(): TransportationController {
  const [activeTab, setActiveTab] = useState<TransportationTab>("all");
  const queries = useTransportationQueryModel(activeTab);
  const mutations = useTransportationMutationModel();
  const state = useTransportationStateModel();
  const derived = useTransportationDerivedData(queries, state);
  const stateActions = useTransportationStateActions(state);
  const retryActions = useTransportationRetryActions(queries);
  const confirmRouteDelete = useRouteDeleteAction(state, stateActions, mutations);
  const saveLocation = useLocationSaveAction(state, mutations);
  const startAssignmentEdit = useAssignmentEditAction(state);
  const confirmAssignmentDelete = useAssignmentDeleteAction(state, stateActions, mutations);
  const saveAssignment = useAssignmentSaveAction(state, queries, stateActions, mutations);

  return {
    activeTab,
    confirmAssignmentDelete,
    confirmRouteDelete,
    saveAssignment,
    saveLocation,
    setActiveTab,
    startAssignmentEdit,
    ...state,
    ...queries.controllerFields,
    ...mutations.controllerFields,
    ...derived,
    ...stateActions,
    ...retryActions,
  };
}

export default function Transportation() {
  const controller = useTransportationController();

  if (controller.isRouteLoading) {
    return <TransportationLoadingState />;
  }

  if (controller.isRouteError) {
    return (
      <TransportationErrorState
        isFetching={controller.isRouteFetching}
        onRetry={controller.retryRouteData}
      />
    );
  }

  return <TransportationWorkspace controller={controller} />;
}

function TransportationLoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function TransportationErrorState({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => Promise<void>;
}) {
  const { t } = useTranslation();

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
          onClick={onRetry}
          disabled={isFetching}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-amber-600 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {t("common.retry", "Retry")}
        </button>
      </div>
    </div>
  );
}

function TransportationWorkspace({ controller }: { controller: TransportationController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-1 pb-6 sm:px-2 md:px-4 lg:gap-4 lg:overflow-hidden lg:px-5 lg:pb-0"
    >
      <TransportationSummary stats={controller.stats} />
      <RoutePanel controller={controller} />
      <RouteDetailDrawer controller={controller} />
      <RouteModal controller={controller} />
      <TransportationConfirmModals controller={controller} />
    </motion.div>
  );
}

function TransportationSummary({ stats }: { stats: TransportationStats }) {
  const { t } = useTranslation();
  const activePercent = stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0;
  const summaryItems: SummaryChipItem[] = [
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
        percent: activePercent,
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
  ];

  return <SummaryChipStrip items={summaryItems} />;
}

function RoutePanel({ controller }: { controller: TransportationController }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100/80 bg-white shadow-sm">
      <RoutePanelHeader onCreateRoute={controller.openCreateRoute} />
      <RouteFilters
        activeTab={controller.activeTab}
        routeCount={controller.filteredRoutes.length}
        search={controller.search}
        setActiveTab={controller.setActiveTab}
        setSearch={controller.setSearch}
      />
      <RoutePanelContent controller={controller} />
    </div>
  );
}

function RoutePanelHeader({ onCreateRoute }: { onCreateRoute: () => void }) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 flex-col justify-between gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center lg:p-5">
      <div>
        <h2 className="text-lg font-bold text-gray-900">
          {t("admin_ops.transportation", "Transportation Routes")}
        </h2>
        <p className="mt-0.5 text-xs text-gray-500">
          {t(
            "admin_ops.transportation_subtitle",
            "Manage all bus routes, drivers, and vehicle assignments",
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={onCreateRoute}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-linear-to-r from-indigo-600 to-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 transition-all duration-300 hover:from-indigo-700 hover:to-indigo-800 hover:shadow-md hover:shadow-indigo-500/30"
      >
        <Plus className="h-4 w-4" />
        {t("admin_ops.add_route", "Add Route")}
      </button>
    </div>
  );
}

function RouteFilters({
  activeTab,
  routeCount,
  search,
  setActiveTab,
  setSearch,
}: {
  activeTab: TransportationTab;
  routeCount: number;
  search: string;
  setActiveTab: Dispatch<SetStateAction<TransportationTab>>;
  setSearch: Dispatch<SetStateAction<string>>;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 flex-col items-stretch gap-3 border-b border-gray-50 px-4 py-3 sm:flex-row sm:items-center lg:px-5">
      <div className="flex shrink-0 gap-1 rounded-xl border border-gray-100 bg-gray-50 p-1">
        {FILTER_TABS.map((tab) => (
          <RouteFilterTab
            key={tab.key}
            activeTab={activeTab}
            fallback={tab.fallback}
            labelKey={tab.labelKey}
            setActiveTab={setActiveTab}
            tabKey={tab.key}
          />
        ))}
      </div>
      <label className="relative flex-1" htmlFor="transport-route-search">
        <span className="sr-only">
          {t("admin_ops.search_transport_routes", "Search routes, drivers, vehicles...")}
        </span>
        <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          id="transport-route-search"
          type="text"
          placeholder={t(
            "admin_ops.search_transport_routes",
            "Search routes, drivers, vehicles...",
          )}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2 ps-10 pe-4 text-sm transition-all focus:border-indigo-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
      </label>
      <div className="shrink-0 text-xs font-medium text-gray-400">
        {t("admin_ops.route_count", "{{count}} route(s)", {
          count: routeCount,
        })}
      </div>
    </div>
  );
}

function RouteFilterTab({
  activeTab,
  fallback,
  labelKey,
  setActiveTab,
  tabKey,
}: {
  activeTab: TransportationTab;
  fallback: string;
  labelKey: string;
  setActiveTab: Dispatch<SetStateAction<TransportationTab>>;
  tabKey: TransportationTab;
}) {
  const { t } = useTranslation();
  const activeClassName =
    activeTab === tabKey
      ? "border border-gray-200 bg-white text-gray-900 shadow-sm"
      : "text-gray-500 hover:text-gray-700";

  return (
    <button
      type="button"
      onClick={() => setActiveTab(tabKey)}
      className={`rounded-lg px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-all ${activeClassName}`}
    >
      {t(labelKey, fallback)}
    </button>
  );
}

function RoutePanelContent({ controller }: { controller: TransportationController }) {
  if (controller.filteredRoutes.length === 0) {
    return <EmptyRoutesState search={controller.search} />;
  }

  return (
    <div className="min-h-0 flex-1 overflow-auto p-4 lg:p-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {controller.filteredRoutes.map((route, index) => (
          <RouteCard
            key={route.id}
            index={index}
            onDelete={controller.setDeleteTarget}
            onEdit={controller.openEditRoute}
            onView={controller.openDetails}
            route={route}
          />
        ))}
      </div>
    </div>
  );
}

function EmptyRoutesState({ search }: { search: string }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-1 flex-col items-center justify-center py-16 text-gray-400">
      <Bus className="mb-3 h-10 w-10 opacity-30" />
      <p className="text-sm font-medium">{t("admin_ops.no_routes_found", "No routes found")}</p>
      <p className="mt-1 text-xs">
        {search
          ? t("admin_ops.try_different_route_search", "Try a different search term")
          : t("admin_ops.add_first_route", "Add your first route to get started")}
      </p>
    </div>
  );
}

function RouteCard({
  index,
  onDelete,
  onEdit,
  onView,
  route,
}: {
  index: number;
  onDelete: (route: TransportationRoute) => void;
  onEdit: (route: TransportationRoute) => void;
  onView: (route: TransportationRoute) => void;
  route: TransportationRoute;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="group flex flex-col rounded-2xl border border-gray-100 bg-white p-4 transition-all duration-300 hover:border-indigo-200/60 hover:shadow-md"
    >
      <RouteCardHeader route={route} />
      <RouteCardFacts route={route} />
      <RouteCardActions onDelete={onDelete} onEdit={onEdit} onView={onView} route={route} />
    </motion.div>
  );
}

function RouteCardHeader({ route }: { route: TransportationRoute }) {
  const { t } = useTranslation();

  return (
    <div className="mb-3 flex items-start justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-linear-to-br from-indigo-50 to-indigo-100 text-indigo-600 transition-transform duration-300 group-hover:scale-105">
          <Bus className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-gray-900">{route.route_name}</h3>
          <span className="text-[11px] text-gray-400">
            {route.vehicle_number || t("admin_ops.no_vehicle_assigned", "No vehicle assigned")}
          </span>
        </div>
      </div>
      <RouteStatusBadge status={route.status} />
    </div>
  );
}

function RouteStatusBadge({ status }: { status: TransportationStatus }) {
  const { t } = useTranslation();
  const statusStyle = STATUS_STYLES[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${statusStyle.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
      {t(`common.status_${status}`, status)}
    </span>
  );
}

function RouteCardFacts({ route }: { route: TransportationRoute }) {
  const { t } = useTranslation();

  return (
    <div className="mb-4 grid flex-1 grid-cols-2 gap-2">
      <div className="flex items-center gap-2 rounded-lg bg-gray-50/80 p-2">
        <User className="h-3.5 w-3.5 text-gray-400" />
        <span className="truncate text-xs text-gray-600">
          {route.driver_name || t("admin_ops.no_driver", "No driver")}
        </span>
      </div>
      <div className="flex items-center gap-2 rounded-lg bg-gray-50/80 p-2">
        <Users className="h-3.5 w-3.5 text-gray-400" />
        <span className="text-xs text-gray-600">
          {t("admin_ops.seat_count", "{{count}} seats", {
            count: route.capacity ?? 0,
          })}
        </span>
      </div>
    </div>
  );
}

function RouteCardActions({
  onDelete,
  onEdit,
  onView,
  route,
}: {
  onDelete: (route: TransportationRoute) => void;
  onEdit: (route: TransportationRoute) => void;
  onView: (route: TransportationRoute) => void;
  route: TransportationRoute;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex gap-2 border-t border-gray-100/80 pt-3">
      <button
        type="button"
        onClick={() => onView(route)}
        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gray-50 py-2 text-xs font-medium text-gray-600 transition-colors hover:bg-indigo-50 hover:text-indigo-700"
      >
        <Eye className="h-3.5 w-3.5" />
        {t("admin_ops.view_details", "View Details")}
      </button>
      <IconActionButton
        label={t("admin_ops.edit_route_named", "Edit {{route}}", { route: route.route_name })}
        onClick={() => onEdit(route)}
        tone="indigo"
      >
        <Pencil className="h-3.5 w-3.5" />
      </IconActionButton>
      <IconActionButton
        label={t("admin_ops.delete_route_named", "Delete {{route}}", { route: route.route_name })}
        onClick={() => onDelete(route)}
        tone="red"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </IconActionButton>
    </div>
  );
}

function IconActionButton({
  children,
  label,
  onClick,
  tone,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
  tone: "indigo" | "red";
}) {
  const toneClassName =
    tone === "red"
      ? "hover:bg-red-50 hover:text-red-600"
      : "hover:bg-indigo-50 hover:text-indigo-600";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-400 transition-colors ${toneClassName}`}
      aria-label={label}
    >
      {children}
    </button>
  );
}

function RouteDetailDrawer({ controller }: { controller: TransportationController }) {
  return (
    <AnimatePresence>
      {controller.detailItem ? (
        <RouteDetailDialog controller={controller} route={controller.detailItem} />
      ) : null}
    </AnimatePresence>
  );
}

function RouteDetailDialog({
  controller,
  route,
}: {
  controller: TransportationController;
  route: TransportationRoute;
}) {
  const { t } = useTranslation();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={controller.closeDetails}
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
      />
      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="transport-route-detail-title"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="relative h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <RouteDetailHeader
          onClose={controller.closeDetails}
          onEdit={controller.openEditRoute}
          route={route}
        />
        <RouteDetailBody controller={controller} route={route} />
      </motion.aside>
    </motion.div>
  );
}

function RouteDetailHeader({
  onClose,
  onEdit,
  route,
}: {
  onClose: () => void;
  onEdit: (route: TransportationRoute) => void;
  route: TransportationRoute;
}) {
  const { t } = useTranslation();

  return (
    <div className="relative overflow-clip bg-linear-to-br from-indigo-600 via-indigo-700 to-purple-700 p-6 text-white">
      <div className="absolute top-0 end-0 h-32 w-32 translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 blur-3xl rtl:-translate-x-1/2" />
      <div className="relative z-10 mb-4 flex items-center justify-between">
        <h2
          id="transport-route-detail-title"
          className="text-sm font-semibold uppercase tracking-wider text-white/80"
        >
          {t("admin_ops.route_details", "Route Details")}
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(route)}
            className="rounded-xl p-2 transition-colors hover:bg-white/10"
            aria-label={t("admin_ops.edit_route", "Edit Route")}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 transition-colors hover:bg-white/10"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="relative z-10 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/20 bg-white/15 backdrop-blur-sm">
          <Bus className="h-6 w-6" />
        </div>
        <div>
          <h3 className="text-xl font-bold">{route.route_name}</h3>
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/20 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-sm">
            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLES[route.status].dot}`} />
            {t(`common.status_${route.status}`, route.status)}
          </span>
        </div>
      </div>
    </div>
  );
}

function RouteDetailBody({
  controller,
  route,
}: {
  controller: TransportationController;
  route: TransportationRoute;
}) {
  return (
    <div className="space-y-5 p-6">
      <RouteFactsGrid route={route} />
      <LiveLocationPanel controller={controller} route={route} />
      <AssignmentsPanel controller={controller} />
    </div>
  );
}

function RouteFactsGrid({ route }: { route: TransportationRoute }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-4">
      <DetailFact
        icon={User}
        label={t("admin_ops.driver", "Driver")}
        value={route.driver_name || t("common.not_assigned", "Not assigned")}
      />
      <DetailFact
        icon={Phone}
        label={t("admin_ops.driver_phone", "Driver Phone")}
        value={route.driver_phone || t("common.not_recorded", "Not recorded")}
      />
      <DetailFact
        icon={Hash}
        label={t("admin_ops.vehicle", "Vehicle")}
        value={route.vehicle_number || t("common.not_assigned", "Not assigned")}
      />
      <DetailFact
        icon={Users}
        label={t("admin_ops.capacity", "Capacity")}
        value={t("admin_ops.seat_count", "{{count}} seats", { count: route.capacity ?? 0 })}
      />
      <DetailFact
        label={t("common.created", "Created")}
        value={route.created_at ? new Date(route.created_at).toLocaleDateString() : "-"}
      />
      <DetailFact
        className="col-span-2"
        icon={MapPin}
        label={t("admin_ops.route_stops", "Route Stops")}
        value={route.stops || t("common.not_recorded", "Not recorded")}
      />
    </div>
  );
}

function DetailFact({
  className = "",
  icon: Icon,
  label,
  value,
}: {
  className?: string;
  icon?: typeof User;
  label: string;
  value: string;
}) {
  return (
    <div className={`rounded-xl bg-gray-50 p-3.5 ${className}`}>
      <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-gray-400">
        {label}
      </span>
      <div className="flex items-start gap-2">
        {Icon ? <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" /> : null}
        <span className="text-sm font-medium text-gray-900">{value}</span>
      </div>
    </div>
  );
}

function LiveLocationPanel({
  controller,
  route,
}: {
  controller: TransportationController;
  route: TransportationRoute;
}) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-emerald-600" />
          <div>
            <p className="text-sm font-bold text-gray-900">
              {t("admin_ops.live_gps_location", "Live GPS location")}
            </p>
            <p className="text-xs text-gray-500">
              {route.location_updated_at
                ? t("admin_ops.last_location_update", "Last update {{date}}", {
                    date: new Date(route.location_updated_at).toLocaleString(),
                  })
                : t("admin_ops.no_location_update", "No location update has been received yet")}
            </p>
          </div>
        </div>
      </div>
      <LocationFields draft={controller.locationDraft} setDraft={controller.setLocationDraft} />
      <button
        type="button"
        onClick={controller.saveLocation}
        disabled={controller.updateLocationPending}
        className="mt-3 w-full rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
      >
        {controller.updateLocationPending
          ? t("common.updating", "Updating...")
          : t("admin_ops.update_live_location", "Update live location")}
      </button>
    </div>
  );
}

function LocationFields({
  draft,
  setDraft,
}: {
  draft: LocationDraft;
  setDraft: Dispatch<SetStateAction<LocationDraft>>;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-3">
      <LocationInput
        id={locationFieldIds.latitude}
        label={t("common.latitude", "Latitude")}
        onChange={(value) => setDraft((current) => ({ ...current, latitude: value }))}
        step="0.000001"
        value={draft.latitude}
      />
      <LocationInput
        id={locationFieldIds.longitude}
        label={t("common.longitude", "Longitude")}
        onChange={(value) => setDraft((current) => ({ ...current, longitude: value }))}
        step="0.000001"
        value={draft.longitude}
      />
      <LocationInput
        id={locationFieldIds.accuracy}
        label={t("admin_ops.accuracy_meters", "Accuracy meters")}
        min="0"
        onChange={(value) => setDraft((current) => ({ ...current, accuracy: value }))}
        step="0.1"
        value={draft.accuracy}
      />
      <LocationInput
        id={locationFieldIds.source}
        inputType="text"
        label={t("common.source", "Source")}
        onChange={(value) => setDraft((current) => ({ ...current, source: value }))}
        placeholder={t("admin_ops.location_source_placeholder", "gps-provider")}
        value={draft.source}
      />
    </div>
  );
}

function LocationInput({
  id,
  inputType = "number",
  label,
  min,
  onChange,
  placeholder,
  step,
  value,
}: {
  id: string;
  inputType?: "number" | "text";
  label: string;
  min?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  step?: string;
  value: string;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={inputType}
        min={min}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl border border-emerald-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100"
      />
    </div>
  );
}

function AssignmentsPanel({ controller }: { controller: TransportationController }) {
  const { t } = useTranslation();

  return (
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
          {controller.routeAssignments.length}
        </span>
      </div>
      <AssignmentList controller={controller} />
      <AssignmentForm controller={controller} />
    </div>
  );
}

function AssignmentList({ controller }: { controller: TransportationController }) {
  if (controller.assignmentsError) {
    return (
      <AssignmentsErrorState
        isFetching={controller.assignmentsFetching}
        onRetry={controller.retryAssignments}
      />
    );
  }

  if (controller.routeAssignments.length === 0) {
    return <EmptyAssignmentsState />;
  }

  return (
    <div className="space-y-2">
      {controller.routeAssignments.map((assignment) => (
        <AssignmentCard
          key={assignment.assignment_id}
          assignment={assignment}
          editingAssignmentId={controller.editingAssignmentId}
          isDeleting={controller.deleteAssignmentPending}
          onDelete={controller.setAssignmentDeleteTarget}
          onEdit={controller.startAssignmentEdit}
        />
      ))}
    </div>
  );
}

function AssignmentsErrorState({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => Promise<void>;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-xs font-semibold text-red-700">
        <div className="flex items-center justify-between gap-3">
          <span>
            {t(
              "admin_ops.transport_assignments_load_failed",
              "Transport assignments could not be loaded.",
            )}
          </span>
          <RetryInlineButton isFetching={isFetching} onRetry={onRetry} />
        </div>
      </div>
    </div>
  );
}

function EmptyAssignmentsState() {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      <div className="rounded-xl border border-dashed border-indigo-200 bg-white/70 p-4 text-center text-xs font-semibold text-gray-500">
        {t("admin_ops.no_route_assignments", "No students are assigned to this route yet.")}
      </div>
    </div>
  );
}

function AssignmentCard({
  assignment,
  editingAssignmentId,
  isDeleting,
  onDelete,
  onEdit,
}: {
  assignment: TransportationAssignment;
  editingAssignmentId: string | null;
  isDeleting: boolean;
  onDelete: (assignment: TransportationAssignment) => void;
  onEdit: (assignment: TransportationAssignment) => void;
}) {
  const editingClassName =
    editingAssignmentId === assignment.assignment_id ? "ring-2 ring-indigo-200" : "";

  return (
    <div className={`rounded-xl bg-white p-3 text-sm shadow-sm ${editingClassName}`}>
      <AssignmentCardHeader
        assignment={assignment}
        isDeleting={isDeleting}
        onDelete={onDelete}
        onEdit={onEdit}
      />
      <AssignmentStops assignment={assignment} />
    </div>
  );
}

function AssignmentCardHeader({
  assignment,
  isDeleting,
  onDelete,
  onEdit,
}: {
  assignment: TransportationAssignment;
  isDeleting: boolean;
  onDelete: (assignment: TransportationAssignment) => void;
  onEdit: (assignment: TransportationAssignment) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-bold text-gray-900">
            {assignment.student_name ?? t("admin_ops.student", "Student")}
          </p>
          <AssignmentStatusBadge status={assignment.assignment_status} />
        </div>
        <p className="text-xs font-semibold text-gray-500">
          {assignment.pickup_time || t("admin_ops.no_pickup_time", "No pickup time")} /{" "}
          {assignment.dropoff_time || t("admin_ops.no_dropoff_time", "No drop-off time")}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => onEdit(assignment)}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-600 transition hover:bg-indigo-100"
        >
          <Pencil className="h-3 w-3" />
          {t("common.edit", "Edit")}
        </button>
        <button
          type="button"
          onClick={() => onDelete(assignment)}
          disabled={isDeleting}
          className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-60"
        >
          {t("common.remove", "Remove")}
        </button>
      </div>
    </div>
  );
}

function AssignmentStatusBadge({ status }: { status: TransportationAssignmentStatus }) {
  const { t } = useTranslation();

  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${ASSIGNMENT_STATUS_STYLES[status]}`}
    >
      {t(`common.status_${status}`, status)}
    </span>
  );
}

function AssignmentStops({ assignment }: { assignment: TransportationAssignment }) {
  const { t } = useTranslation();

  if (!(assignment.pickup_stop || assignment.dropoff_stop)) {
    return null;
  }

  return (
    <p className="mt-2 text-xs font-semibold text-gray-500">
      {assignment.pickup_stop || t("common.not_recorded", "Not recorded")} -{" "}
      {assignment.dropoff_stop || t("common.not_recorded", "Not recorded")}
    </p>
  );
}

function AssignmentForm({ controller }: { controller: TransportationController }) {
  return (
    <div className="mt-3 space-y-3 rounded-xl bg-white p-3">
      <AssignmentFormHeader
        editingAssignmentId={controller.editingAssignmentId}
        onCancel={controller.resetAssignmentDraft}
      />
      <StudentAssignmentField controller={controller} />
      <AssignmentTextFields
        draft={controller.assignmentDraft}
        setDraft={controller.setAssignmentDraft}
      />
      <AssignmentStatusField
        draft={controller.assignmentDraft}
        setDraft={controller.setAssignmentDraft}
      />
      <AssignmentSubmitButton controller={controller} />
    </div>
  );
}

function AssignmentFormHeader({
  editingAssignmentId,
  onCancel,
}: {
  editingAssignmentId: string | null;
  onCancel: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
        {editingAssignmentId
          ? t("admin_ops.edit_route_assignment", "Edit assignment")
          : t("admin_ops.new_route_assignment", "New assignment")}
      </p>
      {editingAssignmentId ? (
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-bold text-indigo-600 transition hover:text-indigo-700"
        >
          {t("common.cancel", "Cancel")}
        </button>
      ) : null}
    </div>
  );
}

function StudentAssignmentField({ controller }: { controller: TransportationController }) {
  const { t } = useTranslation();

  return (
    <>
      <div>
        <label
          className="block text-xs font-semibold text-gray-600"
          htmlFor={assignmentFieldIds.student}
        >
          {t("admin_ops.student", "Student")}
        </label>
        <select
          id={assignmentFieldIds.student}
          value={controller.assignmentDraft.studentId}
          onChange={(event) =>
            controller.setAssignmentDraft((current) => ({
              ...current,
              studentId: event.target.value,
            }))
          }
          disabled={controller.studentsFetching || controller.studentsError}
          className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100 disabled:opacity-60"
        >
          <option value="">
            {controller.studentsFetching
              ? t("common.loading", "Loading...")
              : t("admin_ops.select_student", "Select student")}
          </option>
          {controller.assignableStudents.map((student) => (
            <option key={student.id} value={student.id}>
              {student.name}
            </option>
          ))}
        </select>
      </div>
      <StudentAssignmentState controller={controller} />
    </>
  );
}

function StudentAssignmentState({ controller }: { controller: TransportationController }) {
  const { t } = useTranslation();

  if (controller.studentsError) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
        <span>{t("admin_ops.students_load_failed", "Students could not be loaded.")}</span>
        <RetryInlineButton
          isFetching={controller.studentsFetching}
          onRetry={controller.retryStudents}
        />
      </div>
    );
  }

  if (!controller.studentsFetching && controller.assignableStudents.length === 0) {
    return (
      <p className="text-xs font-semibold text-amber-600">
        {t(
          "admin_ops.no_assignable_students",
          "Every current student already has a transport assignment.",
        )}
      </p>
    );
  }

  return null;
}

function AssignmentTextFields({
  draft,
  setDraft,
}: {
  draft: AssignmentDraft;
  setDraft: Dispatch<SetStateAction<AssignmentDraft>>;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-3">
      <AssignmentTextInput
        id={assignmentFieldIds.pickupStop}
        label={t("admin_ops.pickup_stop", "Pickup stop")}
        onChange={(value) => setDraft((current) => ({ ...current, pickupStop: value }))}
        value={draft.pickupStop}
      />
      <AssignmentTextInput
        id={assignmentFieldIds.dropoffStop}
        label={t("admin_ops.dropoff_stop", "Drop-off stop")}
        onChange={(value) => setDraft((current) => ({ ...current, dropoffStop: value }))}
        value={draft.dropoffStop}
      />
      <AssignmentTextInput
        id={assignmentFieldIds.pickupTime}
        label={t("admin_ops.pickup_time", "Pickup time")}
        onChange={(value) => setDraft((current) => ({ ...current, pickupTime: value }))}
        value={draft.pickupTime}
      />
      <AssignmentTextInput
        id={assignmentFieldIds.dropoffTime}
        label={t("admin_ops.dropoff_time", "Drop-off time")}
        onChange={(value) => setDraft((current) => ({ ...current, dropoffTime: value }))}
        value={draft.dropoffTime}
      />
    </div>
  );
}

function AssignmentTextInput({
  id,
  label,
  onChange,
  value,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <div>
      <label className="text-xs font-semibold text-gray-600" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
      />
    </div>
  );
}

function AssignmentStatusField({
  draft,
  setDraft,
}: {
  draft: AssignmentDraft;
  setDraft: Dispatch<SetStateAction<AssignmentDraft>>;
}) {
  const { t } = useTranslation();

  return (
    <div>
      <label
        className="block text-xs font-semibold text-gray-600"
        htmlFor={assignmentFieldIds.status}
      >
        {t("common.status", "Status")}
      </label>
      <select
        id={assignmentFieldIds.status}
        value={draft.status}
        onChange={(event) => {
          const nextStatus = event.target.value;
          if (isTransportationAssignmentStatus(nextStatus)) {
            setDraft((current) => ({ ...current, status: nextStatus }));
          }
        }}
        className="mt-1 w-full rounded-xl border border-indigo-100 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
      >
        {ASSIGNMENT_STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {t(option.labelKey, option.fallback)}
          </option>
        ))}
      </select>
    </div>
  );
}

function AssignmentSubmitButton({ controller }: { controller: TransportationController }) {
  const isSaving = controller.createAssignmentPending || controller.updateAssignmentPending;
  const isDisabled = isSaving || controller.studentsError || controller.assignmentsError;

  return (
    <button
      type="button"
      onClick={controller.saveAssignment}
      disabled={isDisabled}
      className="w-full rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
    >
      <AssignmentSubmitLabel
        editingAssignmentId={controller.editingAssignmentId}
        isSaving={isSaving}
      />
    </button>
  );
}

function AssignmentSubmitLabel({
  editingAssignmentId,
  isSaving,
}: {
  editingAssignmentId: string | null;
  isSaving: boolean;
}) {
  const { t } = useTranslation();

  if (isSaving) {
    return <>{t("common.saving", "Saving...")}</>;
  }

  if (editingAssignmentId) {
    return <>{t("admin_ops.update_route_assignment", "Update assignment")}</>;
  }

  return <>{t("admin_ops.assign_student_to_route", "Assign student to route")}</>;
}

function RetryInlineButton({
  isFetching,
  onRetry,
}: {
  isFetching: boolean;
  onRetry: () => Promise<void>;
}) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onRetry}
      disabled={isFetching}
      className="inline-flex items-center gap-1 text-red-700 underline-offset-2 hover:underline disabled:opacity-60"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
      {t("common.retry", "Retry")}
    </button>
  );
}

function RouteModal({ controller }: { controller: TransportationController }) {
  if (!controller.showRouteForm) {
    return null;
  }

  return (
    <AddRouteModal
      isOpen={controller.showRouteForm}
      route={controller.routeFormTarget}
      onSaved={controller.updateRouteAfterSave}
      onClose={controller.closeRouteForm}
    />
  );
}

function TransportationConfirmModals({ controller }: { controller: TransportationController }) {
  const { t } = useTranslation();

  return (
    <>
      <ConfirmModal
        isOpen={Boolean(controller.deleteTarget)}
        title={t("admin_ops.delete_route", "Delete Route")}
        message={t("admin_ops.delete_route_message", "Delete {{route}}? This cannot be undone.", {
          route: controller.deleteTarget?.route_name ?? t("admin_ops.route", "Route"),
        })}
        confirmLabel={t("common.delete", "Delete")}
        onConfirm={controller.confirmRouteDelete}
        onCancel={() => controller.setDeleteTarget(null)}
        loading={controller.deleteRoutePending}
      />
      <ConfirmModal
        isOpen={Boolean(controller.assignmentDeleteTarget)}
        title={t("admin_ops.remove_transport_assignment", "Remove transport assignment")}
        message={t(
          "admin_ops.remove_transport_assignment_message",
          "Remove {{student}} from this route?",
          {
            student:
              controller.assignmentDeleteTarget?.student_name ?? t("admin_ops.student", "Student"),
          },
        )}
        confirmLabel={t("common.remove", "Remove")}
        onConfirm={controller.confirmAssignmentDelete}
        onCancel={() => controller.setAssignmentDeleteTarget(null)}
        loading={controller.deleteAssignmentPending}
      />
    </>
  );
}
