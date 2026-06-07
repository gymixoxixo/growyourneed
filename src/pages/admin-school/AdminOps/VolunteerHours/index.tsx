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
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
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
import { adminServiceHourUserTypes } from "../../../../../shared/admin-volunteer-hours";

const USER_TYPES = adminServiceHourUserTypes;
const USER_TYPE_STYLE: Record<ServiceHourUserType, string> = {
  student: "bg-blue-50 text-blue-600",
  parent: "bg-purple-50 text-purple-600",
  staff: "bg-green-50 text-green-600",
};
type VolunteerVerificationFilter = "all" | "true" | "false";

function isServiceHourUserType(value: string): value is ServiceHourUserType {
  return USER_TYPES.some((type) => type === value);
}

function isVolunteerVerificationFilter(
  value: string,
): value is VolunteerVerificationFilter {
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

export default function VolunteerHours() {
  const { t } = useTranslation();
  const [filterUserType, setFilterUserType] = useState<
    "all" | ServiceHourUserType
  >("all");
  const [filterUserId, setFilterUserId] = useState("");
  const [filterVerified, setFilterVerified] =
    useState<VolunteerVerificationFilter>("all");

  const activeFilters = useMemo<ServiceHourFilters>(() => {
    const filters: ServiceHourFilters = {};
    if (filterUserType !== "all") {
      filters.user_type = filterUserType;
    }
    const trimmedUserId = filterUserId.trim();
    if (trimmedUserId) {
      filters.user_id = trimmedUserId;
    }
    if (filterVerified !== "all") {
      filters.verified = filterVerified === "true";
    }
    return filters;
  }, [filterUserId, filterUserType, filterVerified]);

  const isFiltered =
    filterUserType !== "all" ||
    filterUserId.trim().length > 0 ||
    filterVerified !== "all";

  const {
    data: hours = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useVolunteerHours(activeFilters);
  const {
    data: leaderboard = [],
    isLoading: isLeaderboardLoading,
    isError: isLeaderboardError,
    error: leaderboardError,
    refetch: refetchLeaderboard,
  } = useVolunteerLeaderboard();
  const createHour = useCreateServiceHour();
  const verifyHour = useVerifyServiceHour();
  const deleteHour = useDeleteServiceHour();

  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"records" | "leaderboard">(
    "records",
  );

  const [userId, setUserId] = useState("");
  const [userType, setUserType] = useState<ServiceHourUserType>("student");
  const [activity, setActivity] = useState("");
  const [hoursVal, setHoursVal] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [notes, setNotes] = useState("");

  const {
    data: filterUserList,
    isLoading: isFilterUsersLoading,
  } = useUsers({
    role: filterUserType === "all" ? undefined : filterUserType,
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const filterUserOptions = filterUserList?.data ?? [];

  const { data: userList, isLoading: isUsersLoading } = useUsers({
    role: userType,
    limit: 100,
    sortBy: "name",
    sortDir: "asc",
  });
  const userOptions = userList?.data ?? [];
  const isSaveDisabled =
    createHour.isPending || isUsersLoading || userOptions.length === 0;

  useEffect(() => {
    if (!showModal) return;
    if (userOptions.length === 0) {
      setUserId("");
      return;
    }
    if (!userOptions.some((user) => user.id === userId)) {
      setUserId(userOptions[0]?.id ?? "");
    }
  }, [showModal, userId, userOptions]);

  useEffect(() => {
    if (!filterUserId || isFilterUsersLoading) return;
    if (!filterUserOptions.some((user) => user.id === filterUserId)) {
      setFilterUserId("");
    }
  }, [filterUserId, filterUserOptions, isFilterUsersLoading]);

  const userTypeLabel = (value: ServiceHourUserType) =>
    t(`volunteer.user_type_${value}`, formatUserType(value));

  const openCreate = () => {
    setUserType("student");
    setUserId("");
    setActivity("");
    setHoursVal("");
    setActivityDate("");
    setNotes("");
    setShowModal(true);
  };

  const resetFilters = () => {
    setFilterUserType("all");
    setFilterUserId("");
    setFilterVerified("all");
  };

  const handleSave = async () => {
    const parsedHours = Number(hoursVal);
    if (
      !userId.trim() ||
      !activity.trim() ||
      !Number.isFinite(parsedHours) ||
      parsedHours <= 0 ||
      !activityDate
    ) {
      toast.error(t("volunteer.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      await createHour.mutateAsync({
        user_id: userId.trim(),
        user_type: userType,
        activity: activity.trim(),
        hours: parsedHours,
        activity_date: activityDate,
        notes: notes.trim(),
      });
      toast.success(t("volunteer.hours_added", "Hours added"));
      setShowModal(false);
    } catch (saveError) {
      const fallback = t("volunteer.save_error", "Could not add hours");
      toast.error(
        saveError instanceof Error
          ? readErrorMessage(saveError, fallback)
          : fallback,
      );
    }
  };

  const handleVerify = async (id: string) => {
    try {
      await verifyHour.mutateAsync(id);
      toast.success(t("volunteer.hours_verified", "Hours verified"));
    } catch (verifyError) {
      const fallback = t("volunteer.verify_error", "Could not verify");
      toast.error(
        verifyError instanceof Error
          ? readErrorMessage(verifyError, fallback)
          : fallback,
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteHour.mutateAsync(deleteTarget);
      toast.success(t("volunteer.deleted", "Record deleted"));
    } catch (deleteError) {
      const fallback = t("volunteer.delete_error", "Could not delete");
      toast.error(
        deleteError instanceof Error
          ? readErrorMessage(deleteError, fallback)
          : fallback,
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const stats = useMemo(
    () => ({
      total: hours.length,
      totalHours: hours.reduce((sum, record) => sum + record.hours, 0),
      verified: hours.filter((record) => record.verified).length,
      topContributors: leaderboard.length,
    }),
    [hours, leaderboard],
  );

  const summaryItems = [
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
  ] as const;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {[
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
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
        {activeTab === "records" && (
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("volunteer.add_hours", "Add Hours")}
          </button>
        )}
      </div>

      {activeTab === "records" && (
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-gray-500">
              {t("volunteer.filter_type", "Type")}
            </span>
            <select
              value={filterUserType}
              onChange={(event) => {
                const nextType = event.target.value;
                if (nextType === "all") {
                  setFilterUserType("all");
                  setFilterUserId("");
                  return;
                }
                if (isServiceHourUserType(nextType)) {
                  setFilterUserType(nextType);
                  setFilterUserId("");
                }
              }}
              className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">
                {t("volunteer.all_types", "All types")}
              </option>
              {USER_TYPES.map((type) => (
                <option key={type} value={type}>
                  {userTypeLabel(type)}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-gray-500">
              {t("volunteer.filter_person", "Person")}
            </span>
            <select
              value={filterUserId}
              onChange={(event) => setFilterUserId(event.target.value)}
              disabled={isFilterUsersLoading || filterUserOptions.length === 0}
              className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">
                {isFilterUsersLoading
                  ? t("common.loading", "Loading...")
                  : t("volunteer.all_people", "All people")}
              </option>
              {filterUserOptions.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name || user.email}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-gray-500">
              {t("volunteer.filter_verification", "Verification")}
            </span>
            <select
              value={filterVerified}
              onChange={(event) => {
                if (isVolunteerVerificationFilter(event.target.value)) {
                  setFilterVerified(event.target.value);
                }
              }}
              className="h-10 rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700 outline-none transition-all focus:bg-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">
                {t("volunteer.all_verification", "All records")}
              </option>
              <option value="true">
                {t("volunteer.verified", "Verified")}
              </option>
              <option value="false">
                {t("volunteer.unverified", "Unverified")}
              </option>
            </select>
          </label>

          <div className="flex items-end">
            <button
              onClick={resetFilters}
              disabled={!isFiltered}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              <X className="h-4 w-4" />
              {t("common.reset", "Reset")}
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 shadow-sm flex flex-col min-h-0 overflow-hidden">
        {activeTab === "leaderboard" ? (
          isLeaderboardLoading ? (
            <div className="flex items-center justify-center py-24">
              <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : isLeaderboardError ? (
            <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
              <AlertCircle className="w-10 h-10 text-red-400" />
              <p className="text-gray-500 text-sm">
                {leaderboardError?.message ||
                  t(
                    "volunteer.leaderboard_error",
                    "Could not load leaderboard",
                  )}
              </p>
              <button
                onClick={() => refetchLeaderboard()}
                className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : (
            <div className="p-4 md:p-6 xl:p-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
                {leaderboard.slice(0, 9).map((entry: LeaderboardEntry, i) => (
                  <motion.div
                    key={entry.user_id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="flex items-center gap-3 p-4 bg-gray-50/80 rounded-xl border border-gray-100 hover:border-indigo-200 transition-colors"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${
                        i === 0
                          ? "bg-linear-to-br from-amber-400 to-amber-500 text-white shadow-md shadow-amber-500/25"
                          : i === 1
                            ? "bg-linear-to-br from-gray-300 to-gray-400 text-white shadow-md shadow-gray-400/25"
                            : i === 2
                              ? "bg-linear-to-br from-orange-400 to-orange-500 text-white shadow-md shadow-orange-500/25"
                              : "bg-indigo-50 text-indigo-600"
                      }`}
                    >
                      {i < 3 ? <Star className="w-4 h-4" /> : i + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 text-sm truncate">
                        {entry.user_name ?? entry.user_id}
                      </p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${USER_TYPE_STYLE[entry.user_type]}`}
                      >
                        {userTypeLabel(entry.user_type)}
                      </span>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="font-bold text-indigo-600 text-lg">
                        {entry.total_hours}h
                      </p>
                      <p className="text-xs text-gray-400">
                        {t(
                          "volunteer.activities_count",
                          "{{count}} activities",
                          { count: entry.activity_count },
                        )}
                      </p>
                    </div>
                  </motion.div>
                ))}
                {leaderboard.length === 0 && (
                  <div className="md:col-span-3 py-20 text-center">
                    <Users className="w-12 h-12 mx-auto mb-4 text-gray-200" />
                    <p className="text-gray-400 text-sm">
                      {t("volunteer.no_leaderboard", "No leaderboard data yet")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )
        ) : isLoading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
            <AlertCircle className="w-10 h-10 text-red-400" />
            <p className="text-gray-500 text-sm">
              {error?.message ||
                t("volunteer.load_error", "Could not load volunteer records")}
            </p>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              {t("common.retry", "Retry")}
            </button>
          </div>
        ) : hours.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Award className="w-12 h-12 text-gray-200 mb-4" />
            <p className="text-gray-400 text-sm">
              {isFiltered
                ? t(
                    "volunteer.no_filtered_records",
                    "No volunteer records match these filters",
                  )
                : t("volunteer.no_records", "No volunteer records")}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50/80 border-b border-gray-100">
                <tr>
                  {[
                    t("volunteer.person", "Person"),
                    t("volunteer.type", "Type"),
                    t("volunteer.activity", "Activity"),
                    t("volunteer.hours", "Hours"),
                    t("volunteer.date", "Date"),
                    t("volunteer.verified", "Verified"),
                    t("volunteer.actions", "Actions"),
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {hours.map((record: ServiceHour, i) => (
                  <motion.tr
                    key={record.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {record.user_name ?? record.user_id}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${USER_TYPE_STYLE[record.user_type]}`}
                      >
                        {userTypeLabel(record.user_type)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {record.activity}
                    </td>
                    <td className="px-4 py-3 font-semibold text-indigo-600">
                      {record.hours}h
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(record.activity_date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      {record.verified ? (
                        <span className="flex items-center gap-1 text-emerald-600 text-xs font-medium">
                          <CheckCircle className="w-3.5 h-3.5" />
                          {record.verified_by_name ??
                            t("volunteer.yes", "Yes")}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleVerify(record.id)}
                          disabled={verifyHour.isPending}
                          className="text-xs text-indigo-600 hover:underline cursor-pointer disabled:opacity-50 font-medium"
                        >
                          {verifyHour.isPending
                            ? t("common.saving", "Saving...")
                            : t("volunteer.verify", "Verify")}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setDeleteTarget(record.id)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 hover:text-red-600 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">
                {t("volunteer.add_hours", "Add Service Hours")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("volunteer.user_type", "User Type")}
                  </label>
                  <select
                    value={userType}
                    onChange={(e) => {
                      if (!isServiceHourUserType(e.target.value)) {
                        return;
                      }
                      setUserType(e.target.value);
                      setUserId("");
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                  >
                    {USER_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {userTypeLabel(type)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("volunteer.person", "Person")} *
                  </label>
                  <select
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    disabled={isUsersLoading || userOptions.length === 0}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                  >
                    <option value="">
                      {isUsersLoading
                        ? t("common.loading", "Loading...")
                        : t("volunteer.select_person", "Select a person")}
                    </option>
                    {userOptions.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name || user.email}
                      </option>
                    ))}
                  </select>
                  {!isUsersLoading && userOptions.length === 0 ? (
                    <p className="mt-1 text-xs font-medium text-amber-600">
                      {t(
                        "volunteer.no_matching_users",
                        "No users are available for this type.",
                      )}
                    </p>
                  ) : null}
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("volunteer.activity", "Activity")} *
                </label>
                <input
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("volunteer.hours", "Hours")} *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={hoursVal}
                    onChange={(e) => setHoursVal(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("volunteer.date", "Date")} *
                  </label>
                  <input
                    type="date"
                    value={activityDate}
                    onChange={(e) => setActivityDate(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("volunteer.notes", "Notes")}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none bg-gray-50 focus:bg-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleSave}
                disabled={isSaveDisabled}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
              >
                {createHour.isPending
                  ? t("common.saving", "Saving...")
                  : t("common.save", "Save")}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("volunteer.confirm_delete", "Delete Record?")}
        message={t(
          "volunteer.confirm_delete_msg",
          "This action cannot be undone.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteHour.isPending}
      />
    </motion.div>
  );
}
