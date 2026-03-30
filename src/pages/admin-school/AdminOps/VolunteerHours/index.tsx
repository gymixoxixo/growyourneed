import {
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
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreateServiceHour,
  useDeleteServiceHour,
  useVerifyServiceHour,
  useVolunteerHours,
  useVolunteerLeaderboard,
} from "../../../../hooks/admin-school/useAdminVolunteerHours";

interface ServiceHour {
  id: string;
  user_id: string;
  user_type: "student" | "parent" | "staff";
  activity: string;
  hours: number;
  activity_date: string;
  verified: number;
  verified_by: string | null;
  notes: string | null;
  user_name?: string;
  verified_by_name?: string;
}

interface LeaderboardEntry {
  user_id: string;
  user_type: string;
  user_name: string;
  total_hours: number;
  activity_count: number;
}

const USER_TYPES = ["student", "parent", "staff"] as const;
const USER_TYPE_STYLE: Record<string, string> = {
  student: "bg-blue-50 text-blue-600",
  parent: "bg-purple-50 text-purple-600",
  staff: "bg-green-50 text-green-600",
};

export default function VolunteerHours() {
  const { t } = useTranslation();
  const { data: hours = [], isLoading } = useVolunteerHours();
  const { data: leaderboard = [] } = useVolunteerLeaderboard();
  const createHour = useCreateServiceHour();
  const verifyHour = useVerifyServiceHour();
  const deleteHour = useDeleteServiceHour();

  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"records" | "leaderboard">(
    "records",
  );

  const [userId, setUserId] = useState("");
  const [userType, setUserType] =
    useState<(typeof USER_TYPES)[number]>("student");
  const [activity, setActivity] = useState("");
  const [hoursVal, setHoursVal] = useState("");
  const [activityDate, setActivityDate] = useState("");
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setUserId("");
    setUserType("student");
    setActivity("");
    setHoursVal("");
    setActivityDate("");
    setNotes("");
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!userId.trim() || !activity.trim() || !hoursVal || !activityDate) {
      toast.error(t("volunteer.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      await createHour.mutateAsync({
        user_id: userId.trim(),
        user_type: userType,
        activity: activity.trim(),
        hours: Number(hoursVal),
        activity_date: activityDate,
        notes: notes || undefined,
      });
      toast.success(t("volunteer.hours_added", "Hours added"));
      setShowModal(false);
    } catch {
      toast.error(t("volunteer.save_error", "Could not add hours"));
    }
  };

  const handleVerify = async (id: string) => {
    try {
      await verifyHour.mutateAsync(id);
      toast.success(t("volunteer.hours_verified", "Hours verified"));
    } catch {
      toast.error(t("volunteer.verify_error", "Could not verify"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteHour.mutateAsync(deleteTarget);
      toast.success(t("volunteer.deleted", "Record deleted"));
    } catch {
      toast.error(t("volunteer.delete_error", "Could not delete"));
    } finally {
      setDeleteTarget(null);
    }
  };

  const stats = useMemo(() => {
    const list = hours as ServiceHour[];
    return {
      total: list.length,
      totalHours: list.reduce((s, r) => s + r.hours, 0),
      verified: list.filter((r) => r.verified).length,
      topContributors: (leaderboard as LeaderboardEntry[]).length,
    };
  }, [hours, leaderboard]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 shrink-0">
        {[
          {
            label: t("volunteer.tab_records", "Records"),
            value: stats.total,
            icon: Award,
            gradient: "from-indigo-500 to-indigo-600",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: t("volunteer.total_hours", "Total Hours"),
            value: `${stats.totalHours}h`,
            icon: Clock,
            gradient: "from-emerald-500 to-emerald-600",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: t("volunteer.verified", "Verified"),
            value: stats.verified,
            icon: CheckCircle,
            gradient: "from-violet-500 to-violet-600",
            shadow: "shadow-violet-500/20",
          },
          {
            label: t("volunteer.contributors", "Contributors"),
            value: stats.topContributors,
            icon: Trophy,
            gradient: "from-amber-500 to-amber-600",
            shadow: "shadow-amber-500/20",
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${card.gradient} p-4 md:p-5 text-white shadow-lg ${card.shadow} hover:-translate-y-0.5 transition-transform`}
          >
            <div className="absolute -top-4 -inset-e-4 w-20 h-20 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-white/70 uppercase tracking-wider">
                  {card.label}
                </p>
                <p className="text-2xl md:text-3xl font-bold mt-1">
                  {card.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <card.icon className="w-5 h-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Inline Tab Pills + Action */}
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

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 shadow-sm flex flex-col min-h-0 overflow-hidden">
        {activeTab === "leaderboard" ? (
          <div className="p-4 md:p-6 xl:p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
              {(leaderboard as LeaderboardEntry[])
                .slice(0, 9)
                .map((entry, i) => (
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
                        {entry.user_name}
                      </p>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${USER_TYPE_STYLE[entry.user_type] ?? "bg-gray-100 text-gray-500"}`}
                      >
                        {entry.user_type.charAt(0).toUpperCase() +
                          entry.user_type.slice(1)}
                      </span>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="font-bold text-indigo-600 text-lg">
                        {entry.total_hours}h
                      </p>
                      <p className="text-xs text-gray-400">
                        {entry.activity_count} activities
                      </p>
                    </div>
                  </motion.div>
                ))}
              {(leaderboard as LeaderboardEntry[]).length === 0 && (
                <div className="col-span-3 py-20 text-center">
                  <Users className="w-12 h-12 mx-auto mb-4 text-gray-200" />
                  <p className="text-gray-400 text-sm">
                    {t("volunteer.no_leaderboard", "No leaderboard data yet")}
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (hours as ServiceHour[]).length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Award className="w-12 h-12 text-gray-200 mb-4" />
            <p className="text-gray-400 text-sm">
              {t("volunteer.no_records", "No volunteer records")}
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
                {(hours as ServiceHour[]).map((r, i) => (
                  <motion.tr
                    key={r.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    className="hover:bg-gray-50/60 transition-colors"
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">
                      {r.user_name || r.user_id}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${USER_TYPE_STYLE[r.user_type] ?? ""}`}
                      >
                        {r.user_type.charAt(0).toUpperCase() +
                          r.user_type.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{r.activity}</td>
                    <td className="px-4 py-3 font-semibold text-indigo-600">
                      {r.hours}h
                    </td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                      {new Date(r.activity_date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      {r.verified ? (
                        <span className="flex items-center gap-1 text-emerald-600 text-xs font-medium">
                          <CheckCircle className="w-3.5 h-3.5" />
                          {r.verified_by_name ?? t("volunteer.yes", "Yes")}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleVerify(r.id)}
                          disabled={verifyHour.isPending}
                          className="text-xs text-indigo-600 hover:underline cursor-pointer disabled:opacity-50 font-medium"
                        >
                          {t("volunteer.verify", "Verify")}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setDeleteTarget(r.id)}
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
                    {t("volunteer.user_id", "User ID")} *
                  </label>
                  <input
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("volunteer.user_type", "User Type")}
                  </label>
                  <select
                    value={userType}
                    onChange={(e) =>
                      setUserType(e.target.value as typeof userType)
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all bg-gray-50 focus:bg-white"
                  >
                    {USER_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt.charAt(0).toUpperCase() + pt.slice(1)}
                      </option>
                    ))}
                  </select>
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
                disabled={createHour.isPending}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
              >
                {t("common.save", "Save")}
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
      />
    </motion.div>
  );
}
