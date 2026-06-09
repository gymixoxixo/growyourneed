import { isAxiosError } from "axios";
import {
  AlertCircle,
  Award,
  CheckCircle,
  Clock,
  Plus,
  Star,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { AdminSchoolUser } from "../../../../../shared/admin-users";
import { adminServiceHourUserTypes } from "../../../../../shared/admin-volunteer-hours";
import ConfirmModal from "../../../../components/ConfirmModal";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type LeaderboardEntry,
  type ServiceHour,
  type ServiceHourFilters,
  type ServiceHourUserType,
  useCreateServiceHour,
  useDeleteServiceHour,
  useVerifyServiceHour,
  useVolunteerHours,
  useVolunteerLeaderboard,
} from "../../../../hooks/admin-school/useAdminVolunteerHours";
import { useUsers } from "../../../../hooks/admin-school/useUsers";

const USER_TYPES = adminServiceHourUserTypes;
const USER_TYPE_STYLE: Record<ServiceHourUserType, string> = {
  student: "bg-blue-50 text-blue-600",
  parent: "bg-purple-50 text-purple-600",
  staff: "bg-green-50 text-green-600",
};

type VolunteerTab = "records" | "leaderboard";
type VolunteerUserTypeFilter = "all" | ServiceHourUserType;
type VolunteerVerificationFilter = "all" | "true" | "false";

interface VolunteerHourDraft {
  userId: string;
  userType: ServiceHourUserType;
  activity: string;
  hours: string;
  activityDate: string;
  notes: string;
}

interface VolunteerStats {
  total: number;
  totalHours: number;
  verified: number;
  topContributors: number;
}

interface CreateServiceHourFormPayload {
  user_id: string;
  user_type: ServiceHourUserType;
  activity: string;
  hours: number;
  activity_date: string;
  notes: string;
}

interface ValidationFailure {
  translationKey: string;
  fallback: string;
}

type DraftValidationResult =
  | { status: "valid"; payload: CreateServiceHourFormPayload }
  | { status: "invalid"; error: ValidationFailure };

interface VolunteerHoursController {
  activeTab: VolunteerTab;
  createHourPending: boolean;
  deleteHour: ReturnType<typeof useDeleteServiceHour>;
  deleteHourPending: boolean;
  deleteTarget: string | null;
  draft: VolunteerHourDraft;
  filterUserId: string;
  filterUserOptions: AdminSchoolUser[];
  filterUserType: VolunteerUserTypeFilter;
  filterVerified: VolunteerVerificationFilter;
  hours: ServiceHour[];
  hoursError: Error | null;
  isFiltered: boolean;
  isFilterUsersLoading: boolean;
  isHoursError: boolean;
  isHoursLoading: boolean;
  isLeaderboardError: boolean;
  isLeaderboardLoading: boolean;
  isSaveDisabled: boolean;
  isUsersLoading: boolean;
  leaderboard: LeaderboardEntry[];
  leaderboardError: Error | null;
  openCreate: () => void;
  refetchHours: () => Promise<unknown>;
  refetchLeaderboard: () => Promise<unknown>;
  resetFilters: () => void;
  saveDraft: () => Promise<void>;
  setActiveTab: Dispatch<SetStateAction<VolunteerTab>>;
  setDeleteTarget: Dispatch<SetStateAction<string | null>>;
  setDraft: Dispatch<SetStateAction<VolunteerHourDraft>>;
  setFilterUserId: Dispatch<SetStateAction<string>>;
  setFilterUserTypeFromValue: (value: string) => void;
  setFilterVerifiedFromValue: (value: string) => void;
  setShowModal: Dispatch<SetStateAction<boolean>>;
  setUserTypeFromValue: (value: string) => void;
  showModal: boolean;
  stats: VolunteerStats;
  userOptions: AdminSchoolUser[];
  verifyHour: (id: string) => Promise<void>;
  verifyHourPending: boolean;
  confirmDelete: () => Promise<void>;
}

const initialDraft: VolunteerHourDraft = {
  userId: "",
  userType: "student",
  activity: "",
  hours: "",
  activityDate: "",
  notes: "",
};

const emptyHours: ServiceHour[] = [];
const emptyLeaderboard: LeaderboardEntry[] = [];
const emptyUsers: AdminSchoolUser[] = [];

const formFieldIds = {
  userType: "volunteer-user-type",
  person: "volunteer-person",
  activity: "volunteer-activity",
  hours: "volunteer-hours",
  date: "volunteer-date",
  notes: "volunteer-notes",
};

const filterFieldIds = {
  type: "volunteer-filter-type",
  person: "volunteer-filter-person",
  verification: "volunteer-filter-verification",
};

function isServiceHourUserType(value: string): value is ServiceHourUserType {
  return USER_TYPES.some((type) => type === value);
}

function isVolunteerVerificationFilter(value: string): value is VolunteerVerificationFilter {
  return value === "all" || value === "true" || value === "false";
}

function formatUserType(value: ServiceHourUserType) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function readErrorMessage(error: Error, fallback: string) {
  if (!isAxiosError<{ message?: string }>(error)) {
    return fallback;
  }
  return error.response?.data?.message || fallback;
}

function showMutationError(error: unknown, fallback: string) {
  toast.error(error instanceof Error ? readErrorMessage(error, fallback) : fallback);
}

function buildVolunteerFilters(
  filterUserType: VolunteerUserTypeFilter,
  filterUserId: string,
  filterVerified: VolunteerVerificationFilter,
): ServiceHourFilters {
  const filters: ServiceHourFilters = {};
  const trimmedUserId = filterUserId.trim();

  if (filterUserType !== "all") {
    filters.user_type = filterUserType;
  }
  if (trimmedUserId) {
    filters.user_id = trimmedUserId;
  }
  if (filterVerified !== "all") {
    filters.verified = filterVerified === "true";
  }

  return filters;
}

function validateDraft(draft: VolunteerHourDraft): DraftValidationResult {
  const parsedHours = Number(draft.hours);
  const hasRequiredText = Boolean(draft.userId.trim() && draft.activity.trim());

  if (
    !(hasRequiredText && Number.isFinite(parsedHours)) ||
    parsedHours <= 0 ||
    !draft.activityDate
  ) {
    return {
      status: "invalid",
      error: {
        translationKey: "volunteer.fill_required",
        fallback: "Fill in all required fields",
      },
    };
  }

  return {
    status: "valid",
    payload: {
      user_id: draft.userId.trim(),
      user_type: draft.userType,
      activity: draft.activity.trim(),
      hours: parsedHours,
      activity_date: draft.activityDate,
      notes: draft.notes.trim(),
    },
  };
}

function getVolunteerStats(hours: ServiceHour[], leaderboard: LeaderboardEntry[]): VolunteerStats {
  return {
    total: hours.length,
    totalHours: hours.reduce((sum, record) => sum + record.hours, 0),
    verified: hours.filter((record) => record.verified).length,
    topContributors: leaderboard.length,
  };
}

function getDisplayName(user: Pick<AdminSchoolUser, "email" | "name">) {
  return user.name || user.email;
}

function useUserTypeLabel() {
  const { t } = useTranslation();
  return (value: ServiceHourUserType) => t(`volunteer.user_type_${value}`, formatUserType(value));
}

function useVolunteerFilters() {
  const [filterUserType, setFilterUserType] = useState<VolunteerUserTypeFilter>("all");
  const [filterUserId, setFilterUserId] = useState("");
  const [filterVerified, setFilterVerified] = useState<VolunteerVerificationFilter>("all");
  const { filterUserOptions, isFilterUsersLoading } = useVolunteerFilterUserOptions(filterUserType);
  const activeFilters = useMemo(
    () => buildVolunteerFilters(filterUserType, filterUserId, filterVerified),
    [filterUserId, filterUserType, filterVerified],
  );
  const isFiltered =
    filterUserType !== "all" || filterUserId.trim().length > 0 || filterVerified !== "all";
  useVolunteerFilterSync(filterUserId, filterUserOptions, isFilterUsersLoading, setFilterUserId);
  const filterActions = useVolunteerFilterActions(
    setFilterUserId,
    setFilterUserType,
    setFilterVerified,
  );

  return {
    activeFilters,
    filterUserId,
    filterUserOptions,
    filterUserType,
    filterVerified,
    isFiltered,
    isFilterUsersLoading,
    resetFilters: filterActions.resetFilters,
    setFilterUserId,
    setFilterUserTypeFromValue: filterActions.setFilterUserTypeFromValue,
    setFilterVerifiedFromValue: filterActions.setFilterVerifiedFromValue,
  };
}

function useVolunteerFilterUserOptions(filterUserType: VolunteerUserTypeFilter) {
  const filterUsersQuery = useUsers({
    role: filterUserType === "all" ? undefined : filterUserType,
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });

  return {
    filterUserOptions: filterUsersQuery.data?.data ?? emptyUsers,
    isFilterUsersLoading: filterUsersQuery.isLoading,
  };
}

function useVolunteerFilterSync(
  filterUserId: string,
  filterUserOptions: AdminSchoolUser[],
  isFilterUsersLoading: boolean,
  setFilterUserId: Dispatch<SetStateAction<string>>,
) {
  useEffect(() => {
    if (!filterUserId || isFilterUsersLoading) {
      return;
    }
    if (!filterUserOptions.some((user) => user.id === filterUserId)) {
      setFilterUserId("");
    }
  }, [filterUserId, filterUserOptions, isFilterUsersLoading, setFilterUserId]);
}

function useVolunteerFilterActions(
  setFilterUserId: Dispatch<SetStateAction<string>>,
  setFilterUserType: Dispatch<SetStateAction<VolunteerUserTypeFilter>>,
  setFilterVerified: Dispatch<SetStateAction<VolunteerVerificationFilter>>,
) {
  const resetFilters = () => {
    setFilterUserType("all");
    setFilterUserId("");
    setFilterVerified("all");
  };

  const setFilterUserTypeFromValue = (value: string) => {
    if (value === "all") {
      setFilterUserType("all");
      setFilterUserId("");
      return;
    }
    if (isServiceHourUserType(value)) {
      setFilterUserType(value);
      setFilterUserId("");
    }
  };

  const setFilterVerifiedFromValue = (value: string) => {
    if (isVolunteerVerificationFilter(value)) {
      setFilterVerified(value);
    }
  };

  return { resetFilters, setFilterUserTypeFromValue, setFilterVerifiedFromValue };
}

function useVolunteerDraft() {
  const [showModal, setShowModal] = useState(false);
  const [draft, setDraft] = useState<VolunteerHourDraft>({ ...initialDraft });
  const userType = draft.userType;
  const userQuery = useUsers({
    role: userType,
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const userOptions = userQuery.data?.data ?? emptyUsers;

  useEffect(() => {
    if (!showModal) {
      return;
    }
    if (userOptions.length === 0) {
      setDraft((current) => ({ ...current, userId: "" }));
      return;
    }
    if (!userOptions.some((user) => user.id === draft.userId)) {
      setDraft((current) => ({ ...current, userId: userOptions[0]?.id ?? "" }));
    }
  }, [draft.userId, showModal, userOptions]);

  const openCreate = () => {
    setDraft({ ...initialDraft });
    setShowModal(true);
  };

  const setUserTypeFromValue = (value: string) => {
    if (!isServiceHourUserType(value)) {
      return;
    }
    setDraft((current) => ({ ...current, userId: "", userType: value }));
  };

  return {
    draft,
    isUsersLoading: userQuery.isLoading,
    openCreate,
    setDraft,
    setShowModal,
    setUserTypeFromValue,
    showModal,
    userOptions,
  };
}

function useVolunteerData(activeFilters: ServiceHourFilters) {
  const hoursQuery = useVolunteerHours(activeFilters);
  const leaderboardQuery = useVolunteerLeaderboard();

  return {
    hours: hoursQuery.data ?? emptyHours,
    hoursError: hoursQuery.error,
    isHoursError: hoursQuery.isError,
    isHoursLoading: hoursQuery.isLoading,
    isLeaderboardError: leaderboardQuery.isError,
    isLeaderboardLoading: leaderboardQuery.isLoading,
    leaderboard: leaderboardQuery.data ?? emptyLeaderboard,
    leaderboardError: leaderboardQuery.error,
    refetchHours: hoursQuery.refetch,
    refetchLeaderboard: leaderboardQuery.refetch,
  };
}

function useVolunteerMutations() {
  const createHour = useCreateServiceHour();
  const verifyHourMutation = useVerifyServiceHour();
  const deleteHour = useDeleteServiceHour();

  return {
    createHour,
    createHourPending: createHour.isPending,
    deleteHour,
    deleteHourPending: deleteHour.isPending,
    verifyHourMutation,
    verifyHourPending: verifyHourMutation.isPending,
  };
}

type VolunteerDraftModel = ReturnType<typeof useVolunteerDraft>;
type VolunteerMutationModel = ReturnType<typeof useVolunteerMutations>;

function useSaveDraftAction(draftModel: VolunteerDraftModel, mutations: VolunteerMutationModel) {
  const { t } = useTranslation();

  return async () => {
    const validation = validateDraft(draftModel.draft);
    if (validation.status === "invalid") {
      toast.error(t(validation.error.translationKey, validation.error.fallback));
      return;
    }

    try {
      await mutations.createHour.mutateAsync(validation.payload);
      toast.success(t("volunteer.hours_added", "Hours added"));
      draftModel.setShowModal(false);
    } catch (error) {
      showMutationError(error, t("volunteer.save_error", "Could not add hours"));
    }
  };
}

function useVerifyHourAction(mutations: VolunteerMutationModel) {
  const { t } = useTranslation();

  return async (id: string) => {
    try {
      await mutations.verifyHourMutation.mutateAsync(id);
      toast.success(t("volunteer.hours_verified", "Hours verified"));
    } catch (error) {
      showMutationError(error, t("volunteer.verify_error", "Could not verify"));
    }
  };
}

function useDeleteHourAction(
  deleteTarget: string | null,
  setDeleteTarget: Dispatch<SetStateAction<string | null>>,
  mutations: VolunteerMutationModel,
) {
  const { t } = useTranslation();

  return async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await mutations.deleteHour.mutateAsync(deleteTarget);
      toast.success(t("volunteer.deleted", "Record deleted"));
    } catch (error) {
      showMutationError(error, t("volunteer.delete_error", "Could not delete"));
    } finally {
      setDeleteTarget(null);
    }
  };
}

function useVolunteerHoursController(): VolunteerHoursController {
  const [activeTab, setActiveTab] = useState<VolunteerTab>("records");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const filters = useVolunteerFilters();
  const draftModel = useVolunteerDraft();
  const data = useVolunteerData(filters.activeFilters);
  const mutations = useVolunteerMutations();
  const saveDraft = useSaveDraftAction(draftModel, mutations);
  const verifyHour = useVerifyHourAction(mutations);
  const confirmDelete = useDeleteHourAction(deleteTarget, setDeleteTarget, mutations);
  const stats = useMemo(
    () => getVolunteerStats(data.hours, data.leaderboard),
    [data.hours, data.leaderboard],
  );

  return {
    activeTab,
    confirmDelete,
    deleteTarget,
    isSaveDisabled:
      mutations.createHourPending ||
      draftModel.isUsersLoading ||
      draftModel.userOptions.length === 0,
    saveDraft,
    setActiveTab,
    setDeleteTarget,
    stats,
    verifyHour,
    ...filters,
    ...draftModel,
    ...data,
    ...mutations,
  };
}

export default function VolunteerHours() {
  const controller = useVolunteerHoursController();

  return <VolunteerHoursWorkspace controller={controller} />;
}

function VolunteerHoursWorkspace({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();
  const deleteHour = controller.deleteHour;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4"
    >
      <VolunteerSummary stats={controller.stats} />
      <VolunteerHeader controller={controller} />
      {controller.activeTab === "records" ? <VolunteerFilters controller={controller} /> : null}
      <VolunteerContent controller={controller} />
      <ServiceHourModal controller={controller} />
      <ConfirmModal
        isOpen={Boolean(controller.deleteTarget)}
        title={t("volunteer.confirm_delete", "Delete Record?")}
        message={t("volunteer.confirm_delete_msg", "This action cannot be undone.")}
        onConfirm={controller.confirmDelete}
        onCancel={() => controller.setDeleteTarget(null)}
        loading={deleteHour.isPending}
      />
    </motion.div>
  );
}

function VolunteerSummary({ stats }: { stats: VolunteerStats }) {
  const { t } = useTranslation();
  const summaryItems: SummaryChipItem[] = [
    {
      key: "records",
      label: t("volunteer.tab_records", "Records"),
      value: stats.total,
      icon: Award,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "hours",
      label: t("volunteer.total_hours", "Total Hours"),
      value: `${stats.totalHours}h`,
      icon: Clock,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "verified",
      label: t("volunteer.verified", "Verified"),
      value: stats.verified,
      icon: CheckCircle,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
    {
      key: "contributors",
      label: t("volunteer.contributors", "Contributors"),
      value: stats.topContributors,
      icon: Trophy,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
  ];

  return <SummaryChipStrip items={summaryItems} />;
}

function VolunteerHeader({ controller }: { controller: VolunteerHoursController }) {
  return (
    <div className="flex shrink-0 items-center justify-between">
      <VolunteerTabs activeTab={controller.activeTab} setActiveTab={controller.setActiveTab} />
      {controller.activeTab === "records" ? (
        <AddHoursButton onClick={controller.openCreate} />
      ) : null}
    </div>
  );
}

function VolunteerTabs({
  activeTab,
  setActiveTab,
}: {
  activeTab: VolunteerTab;
  setActiveTab: Dispatch<SetStateAction<VolunteerTab>>;
}) {
  const { t } = useTranslation();
  const tabs = [
    {
      key: "records" as const,
      label: t("volunteer.tab_records", "Records"),
      icon: Award,
    },
    {
      key: "leaderboard" as const,
      label: t("volunteer.tab_leaderboard", "Leaderboard"),
      icon: Trophy,
    },
  ];

  return (
    <div className="flex items-center gap-2">
      {tabs.map((tab) => (
        <VolunteerTabButton
          key={tab.key}
          activeTab={activeTab}
          icon={tab.icon}
          label={tab.label}
          setActiveTab={setActiveTab}
          tabKey={tab.key}
        />
      ))}
    </div>
  );
}

function VolunteerTabButton({
  activeTab,
  icon: Icon,
  label,
  setActiveTab,
  tabKey,
}: {
  activeTab: VolunteerTab;
  icon: typeof Award;
  label: string;
  setActiveTab: Dispatch<SetStateAction<VolunteerTab>>;
  tabKey: VolunteerTab;
}) {
  const activeClassName =
    activeTab === tabKey
      ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
      : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50";

  return (
    <button
      type="button"
      onClick={() => setActiveTab(tabKey)}
      className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${activeClassName}`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function AddHoursButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
    >
      <Plus className="h-4 w-4" />
      {t("volunteer.add_hours", "Add Hours")}
    </button>
  );
}

function VolunteerFilters({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto]">
      <FilterTypeSelect controller={controller} />
      <FilterPersonSelect controller={controller} />
      <FilterVerificationSelect controller={controller} />
      <div className="flex items-end">
        <button
          type="button"
          onClick={controller.resetFilters}
          disabled={!controller.isFiltered}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
        >
          <X className="h-4 w-4" />
          {t("common.reset", "Reset")}
        </button>
      </div>
    </div>
  );
}

function FilterTypeSelect({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();
  const userTypeLabel = useUserTypeLabel();

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500" htmlFor={filterFieldIds.type}>
        {t("volunteer.filter_type", "Type")}
      </label>
      <select
        id={filterFieldIds.type}
        value={controller.filterUserType}
        onChange={(event) => controller.setFilterUserTypeFromValue(event.target.value)}
        className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
      >
        <option value="all">{t("volunteer.all_types", "All types")}</option>
        {USER_TYPES.map((type) => (
          <option key={type} value={type}>
            {userTypeLabel(type)}
          </option>
        ))}
      </select>
    </div>
  );
}

function FilterPersonSelect({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500" htmlFor={filterFieldIds.person}>
        {t("volunteer.filter_person", "Person")}
      </label>
      <select
        id={filterFieldIds.person}
        value={controller.filterUserId}
        onChange={(event) => controller.setFilterUserId(event.target.value)}
        disabled={controller.isFilterUsersLoading || controller.filterUserOptions.length === 0}
        className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <option value="">
          {controller.isFilterUsersLoading
            ? t("common.loading", "Loading...")
            : t("volunteer.all_people", "All people")}
        </option>
        {controller.filterUserOptions.map((user) => (
          <option key={user.id} value={user.id}>
            {getDisplayName(user)}
          </option>
        ))}
      </select>
    </div>
  );
}

function FilterVerificationSelect({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-gray-500" htmlFor={filterFieldIds.verification}>
        {t("volunteer.filter_verification", "Verification")}
      </label>
      <select
        id={filterFieldIds.verification}
        value={controller.filterVerified}
        onChange={(event) => controller.setFilterVerifiedFromValue(event.target.value)}
        className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
      >
        <option value="all">{t("volunteer.all_verification", "All records")}</option>
        <option value="true">{t("volunteer.verified", "Verified")}</option>
        <option value="false">{t("volunteer.unverified", "Unverified")}</option>
      </select>
    </div>
  );
}

function VolunteerContent({ controller }: { controller: VolunteerHoursController }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100/80 bg-white shadow-sm">
      {controller.activeTab === "leaderboard" ? (
        <LeaderboardContent controller={controller} />
      ) : (
        <RecordsContent controller={controller} />
      )}
    </div>
  );
}

function LeaderboardContent({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  if (controller.isLeaderboardLoading) {
    return <LoadingPanel />;
  }

  if (controller.isLeaderboardError) {
    return (
      <ErrorPanel
        message={
          controller.leaderboardError?.message ||
          t("volunteer.leaderboard_error", "Could not load leaderboard")
        }
        onRetry={controller.refetchLeaderboard}
      />
    );
  }

  if (controller.leaderboard.length === 0) {
    return (
      <EmptyPanel
        icon={<Users className="mx-auto mb-4 h-12 w-12 text-gray-200" />}
        message={t("volunteer.no_leaderboard", "No leaderboard data yet")}
      />
    );
  }

  return <LeaderboardGrid entries={controller.leaderboard.slice(0, 9)} />;
}

function LeaderboardGrid({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <div className="p-4 md:p-6 xl:p-8">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
        {entries.map((entry, index) => (
          <LeaderboardCard entry={entry} index={index} key={entry.user_id} />
        ))}
      </div>
    </div>
  );
}

function LeaderboardCard({ entry, index }: { entry: LeaderboardEntry; index: number }) {
  const { t } = useTranslation();
  const userTypeLabel = useUserTypeLabel();

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/80 p-4 transition-colors hover:border-indigo-200"
    >
      <RankBadge index={index} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900">
          {entry.user_name ?? entry.user_id}
        </p>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-medium ${USER_TYPE_STYLE[entry.user_type]}`}
        >
          {userTypeLabel(entry.user_type)}
        </span>
      </div>
      <div className="shrink-0 text-end">
        <p className="text-lg font-bold text-indigo-600">{entry.total_hours}h</p>
        <p className="text-xs text-gray-400">
          {t("volunteer.activities_count", "{{count}} activities", {
            count: entry.activity_count,
          })}
        </p>
      </div>
    </motion.div>
  );
}

function RankBadge({ index }: { index: number }) {
  return (
    <div
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${getRankClassName(index)}`}
    >
      {getRankContent(index)}
    </div>
  );
}

function getRankClassName(index: number) {
  if (index === 0) {
    return "bg-linear-to-br from-amber-400 to-amber-500 text-white shadow-md shadow-amber-500/25";
  }
  if (index === 1) {
    return "bg-linear-to-br from-gray-300 to-gray-400 text-white shadow-md shadow-gray-400/25";
  }
  if (index === 2) {
    return "bg-linear-to-br from-orange-400 to-orange-500 text-white shadow-md shadow-orange-500/25";
  }
  return "bg-indigo-50 text-indigo-600";
}

function getRankContent(index: number): ReactNode {
  if (index < 3) {
    return <Star className="h-4 w-4" />;
  }
  return index + 1;
}

function RecordsContent({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  if (controller.isHoursLoading) {
    return <LoadingPanel />;
  }

  if (controller.isHoursError) {
    return (
      <ErrorPanel
        message={
          controller.hoursError?.message ||
          t("volunteer.load_error", "Could not load volunteer records")
        }
        onRetry={controller.refetchHours}
      />
    );
  }

  if (controller.hours.length === 0) {
    return (
      <EmptyPanel
        icon={<Award className="mx-auto mb-4 h-12 w-12 text-gray-200" />}
        message={
          controller.isFiltered
            ? t("volunteer.no_filtered_records", "No volunteer records match these filters")
            : t("volunteer.no_records", "No volunteer records")
        }
      />
    );
  }

  return <RecordsTable controller={controller} />;
}

function LoadingPanel() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
    </div>
  );
}

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => Promise<unknown> }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
      <AlertCircle className="h-10 w-10 text-red-400" />
      <p className="text-sm text-gray-500">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
      >
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyPanel({ icon, message }: { icon: ReactNode; message: string }) {
  return (
    <div className="py-20 text-center">
      {icon}
      <p className="text-sm text-gray-400">{message}</p>
    </div>
  );
}

function RecordsTable({ controller }: { controller: VolunteerHoursController }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <RecordsTableHead />
        <tbody className="divide-y divide-gray-50">
          {controller.hours.map((record, index) => (
            <ServiceHourRow
              index={index}
              key={record.id}
              onDelete={controller.setDeleteTarget}
              onVerify={controller.verifyHour}
              record={record}
              verifyPending={controller.verifyHourPending}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RecordsTableHead() {
  const { t } = useTranslation();
  const headers = [
    t("volunteer.person", "Person"),
    t("volunteer.type", "Type"),
    t("volunteer.activity", "Activity"),
    t("volunteer.hours", "Hours"),
    t("volunteer.date", "Date"),
    t("volunteer.verified", "Verified"),
    t("volunteer.actions", "Actions"),
  ];

  return (
    <thead className="border-b border-gray-100 bg-gray-50/80">
      <tr>
        {headers.map((header) => (
          <th
            key={header}
            className="px-4 py-3 text-start text-xs font-medium uppercase tracking-wider text-gray-500"
          >
            {header}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function ServiceHourRow({
  index,
  onDelete,
  onVerify,
  record,
  verifyPending,
}: {
  index: number;
  onDelete: (id: string) => void;
  onVerify: (id: string) => Promise<void>;
  record: ServiceHour;
  verifyPending: boolean;
}) {
  return (
    <motion.tr
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: index * 0.02 }}
      className="transition-colors hover:bg-gray-50/60"
    >
      <td className="px-4 py-3 font-medium text-gray-900">{record.user_name ?? record.user_id}</td>
      <td className="px-4 py-3">
        <UserTypePill userType={record.user_type} />
      </td>
      <td className="px-4 py-3 text-gray-700">{record.activity}</td>
      <td className="px-4 py-3 font-semibold text-indigo-600">{record.hours}h</td>
      <td className="whitespace-nowrap px-4 py-3 text-gray-500">
        {new Date(record.activity_date).toLocaleDateString()}
      </td>
      <td className="px-4 py-3">
        <VerificationCell onVerify={onVerify} record={record} verifyPending={verifyPending} />
      </td>
      <td className="px-4 py-3">
        <DeleteRecordButton onClick={() => onDelete(record.id)} />
      </td>
    </motion.tr>
  );
}

function UserTypePill({ userType }: { userType: ServiceHourUserType }) {
  const userTypeLabel = useUserTypeLabel();

  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${USER_TYPE_STYLE[userType]}`}>
      {userTypeLabel(userType)}
    </span>
  );
}

function VerificationCell({
  onVerify,
  record,
  verifyPending,
}: {
  onVerify: (id: string) => Promise<void>;
  record: ServiceHour;
  verifyPending: boolean;
}) {
  const { t } = useTranslation();

  if (record.verified) {
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-emerald-600">
        <CheckCircle className="h-3.5 w-3.5" />
        {record.verified_by_name ?? t("volunteer.yes", "Yes")}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onVerify(record.id)}
      disabled={verifyPending}
      className="cursor-pointer text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50"
    >
      {verifyPending ? t("common.saving", "Saving...") : t("volunteer.verify", "Verify")}
    </button>
  );
}

function DeleteRecordButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-lg p-1.5 text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
      aria-label={t("volunteer.confirm_delete", "Delete Record?")}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}

function ServiceHourModal({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="volunteer-add-hours-title"
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <h3 id="volunteer-add-hours-title" className="font-bold text-gray-900">
            {t("volunteer.add_hours", "Add Service Hours")}
          </h3>
          <button
            type="button"
            onClick={() => controller.setShowModal(false)}
            className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <ServiceHourForm controller={controller} />
      </motion.div>
    </div>
  );
}

function ServiceHourForm({ controller }: { controller: VolunteerHoursController }) {
  return (
    <>
      <div className="flex flex-col gap-4 p-6">
        <UserSelectionFields controller={controller} />
        <ActivityField controller={controller} />
        <HourDateFields controller={controller} />
        <NotesField controller={controller} />
      </div>
      <ServiceHourFormFooter controller={controller} />
    </>
  );
}

function UserSelectionFields({ controller }: { controller: VolunteerHoursController }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <UserTypeField controller={controller} />
      <PersonField controller={controller} />
    </div>
  );
}

function UserTypeField({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();
  const userTypeLabel = useUserTypeLabel();

  return (
    <div>
      <label
        className="mb-1 block text-xs font-medium text-gray-500"
        htmlFor={formFieldIds.userType}
      >
        {t("volunteer.user_type", "User Type")}
      </label>
      <select
        id={formFieldIds.userType}
        value={controller.draft.userType}
        onChange={(event) => controller.setUserTypeFromValue(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        {USER_TYPES.map((type) => (
          <option key={type} value={type}>
            {userTypeLabel(type)}
          </option>
        ))}
      </select>
    </div>
  );
}

function PersonField({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-gray-500" htmlFor={formFieldIds.person}>
        {t("volunteer.person", "Person")} *
      </label>
      <select
        id={formFieldIds.person}
        value={controller.draft.userId}
        onChange={(event) =>
          controller.setDraft((current) => ({ ...current, userId: event.target.value }))
        }
        disabled={controller.isUsersLoading || controller.userOptions.length === 0}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      >
        <option value="">
          {controller.isUsersLoading
            ? t("common.loading", "Loading...")
            : t("volunteer.select_person", "Select a person")}
        </option>
        {controller.userOptions.map((user) => (
          <option key={user.id} value={user.id}>
            {getDisplayName(user)}
          </option>
        ))}
      </select>
      {!controller.isUsersLoading && controller.userOptions.length === 0 ? (
        <p className="mt-1 text-xs font-medium text-amber-600">
          {t("volunteer.no_matching_users", "No users are available for this type.")}
        </p>
      ) : null}
    </div>
  );
}

function ActivityField({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div>
      <label
        className="mb-1 block text-xs font-medium text-gray-500"
        htmlFor={formFieldIds.activity}
      >
        {t("volunteer.activity", "Activity")} *
      </label>
      <input
        id={formFieldIds.activity}
        value={controller.draft.activity}
        onChange={(event) =>
          controller.setDraft((current) => ({ ...current, activity: event.target.value }))
        }
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function HourDateFields({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-3">
      <FormInput
        id={formFieldIds.hours}
        inputMode="decimal"
        label={`${t("volunteer.hours", "Hours")} *`}
        min={0}
        onChange={(value) => controller.setDraft((current) => ({ ...current, hours: value }))}
        step={0.5}
        type="number"
        value={controller.draft.hours}
      />
      <FormInput
        id={formFieldIds.date}
        label={`${t("volunteer.date", "Date")} *`}
        onChange={(value) =>
          controller.setDraft((current) => ({ ...current, activityDate: value }))
        }
        type="date"
        value={controller.draft.activityDate}
      />
    </div>
  );
}

function NotesField({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-gray-500" htmlFor={formFieldIds.notes}>
        {t("volunteer.notes", "Notes")}
      </label>
      <textarea
        id={formFieldIds.notes}
        value={controller.draft.notes}
        onChange={(event) =>
          controller.setDraft((current) => ({ ...current, notes: event.target.value }))
        }
        rows={2}
        className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function FormInput({
  id,
  inputMode,
  label,
  min,
  onChange,
  step,
  type,
  value,
}: {
  id: string;
  inputMode?: "decimal";
  label: string;
  min?: number;
  onChange: (value: string) => void;
  step?: number;
  type: "date" | "number";
  value: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-gray-500" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        inputMode={inputMode}
        min={min}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function ServiceHourFormFooter({ controller }: { controller: VolunteerHoursController }) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-end gap-2 px-6 pb-5">
      <button
        type="button"
        onClick={() => controller.setShowModal(false)}
        className="cursor-pointer rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-600 transition-colors hover:bg-gray-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={controller.saveDraft}
        disabled={controller.isSaveDisabled}
        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700 disabled:opacity-60"
      >
        {controller.createHourPending ? t("common.saving", "Saving...") : t("common.save", "Save")}
      </button>
    </div>
  );
}
