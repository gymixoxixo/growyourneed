import {
  Award,
  Edit2,
  Gift,
  Loader2,
  Star,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useAwardBadge,
  useBadgeLeaderboard,
  useBadges,
  useDeleteBadge,
  useUpdateBadge,
} from "../../../../hooks/admin-school/useBadges";
import { useStudents } from "../../../../hooks/admin-school/useStudents";
import type { Badge } from "../../../../types";
import CreateBadgeModal from "./CreateBadgeModal";

export default function Badges() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("active");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Badge | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCriteria, setEditCriteria] = useState("");
  const [awardBadge, setAwardBadge] = useState<Badge | null>(null);
  const [awardStudentId, setAwardStudentId] = useState("");
  const [awardNote, setAwardNote] = useState("");
  const { data: badges, isLoading, isError } = useBadges();
  const { data: leaderboard, isLoading: lbLoading } = useBadgeLeaderboard();
  const { data: students } = useStudents();
  const updateBadge = useUpdateBadge();
  const deleteBadge = useDeleteBadge();
  const awardBadgeMutation = useAwardBadge();

  const stats = useMemo(() => {
    const all = badges ?? [];
    return {
      total: all.length,
      active: all.filter((b: Badge) => b.name).length,
    };
  }, [badges]);

  const openEdit = (b: Badge) => {
    setEditTarget(b);
    setEditName(b.name);
    setEditDesc(b.description || "");
    setEditCriteria(b.criteria || "");
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editName.trim()) return;
    updateBadge.mutate(
      {
        id: editTarget.id,
        name: editName,
        description: editDesc || undefined,
        criteria: editCriteria || undefined,
      },
      {
        onSuccess: () => {
          setEditTarget(null);
          toast.success("Badge updated");
        },
        onError: () => toast.error("Failed to update"),
      },
    );
  };

  const renderContent = () => {
    if (activeTab === "leaderboard") {
      return (
        <>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 shrink-0">
            Leaderboard
          </h1>
          <p className="text-gray-500 mb-6 text-sm shrink-0">
            Students ranked by badge count
          </p>
          {lbLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : !leaderboard || leaderboard.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <Trophy className="w-16 h-16 text-gray-200 mb-6" />
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                No Rankings Yet
              </h2>
              <p className="text-gray-500 text-sm max-w-md">
                Award badges to students to see them appear on the leaderboard.
                Use the <strong>Award</strong> button on any badge to get
                started.
              </p>
            </div>
          ) : (
            <div className="border border-gray-100 rounded-2xl overflow-hidden">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider w-16">
                      Rank
                    </th>
                    <th className="px-4 py-3 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Student
                    </th>
                    <th className="px-4 py-3 text-end text-xs font-semibold text-gray-500 uppercase tracking-wider w-32">
                      Badges
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {leaderboard.map((entry, idx) => {
                    const rank = idx + 1;
                    const medalColor =
                      rank === 1
                        ? "text-yellow-500"
                        : rank === 2
                          ? "text-gray-400"
                          : rank === 3
                            ? "text-amber-600"
                            : "text-gray-300";
                    return (
                      <tr
                        key={entry.student_id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="px-4 py-3">
                          {rank <= 3 ? (
                            <Trophy
                              className={`w-5 h-5 ${medalColor}`}
                              fill="currentColor"
                            />
                          ) : (
                            <span className="text-sm font-semibold text-gray-400">
                              {rank}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-bold text-indigo-600">
                              {entry.student_name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <span className="text-sm font-medium text-gray-900">
                              {entry.student_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {entry.badge_count}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      );
    }
    // Active badges (default)
    return (
      <>
        <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
          {t("credentials.badges_title")}
        </h1>
        <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base xl:text-lg shrink-0">
          {t("credentials.manage_digital")}
        </p>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {badges?.map((badge: Badge) => (
              <div
                key={badge.id}
                className="flex flex-col items-center p-6 bg-gray-50 rounded-3xl border border-gray-100 hover:border-indigo-200 transition-all group relative"
              >
                <div className="absolute top-2 end-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => {
                      setAwardBadge(badge);
                      setAwardStudentId("");
                      setAwardNote("");
                    }}
                    className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                    title="Award to student"
                  >
                    <Gift className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openEdit(badge)}
                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(badge.id)}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4 group-hover:scale-110 transition-transform">
                  <Star className="w-10 h-10 text-yellow-500 fill-yellow-500" />
                </div>
                <h3 className="font-bold text-gray-900 text-center mb-1">
                  {badge.name}
                </h3>
                <p className="text-[10px] text-gray-500 text-center">
                  {badge.description}
                </p>
              </div>
            ))}
            {(!badges || badges.length === 0) && (
              <div className="col-span-full py-20 text-center text-gray-500 italic border border-dashed rounded-3xl">
                {t("credentials.no_badges")}
              </div>
            )}
          </div>
        )}
      </>
    );
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 to-yellow-600 p-5 text-white shadow-lg shadow-amber-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Total Badges
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.total}</p>
            </div>
            <Award className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Active
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.active}</p>
            </div>
            <TrendingUp className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-orange-500 to-amber-600 p-5 text-white shadow-lg shadow-orange-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-center">
            <Star className="w-8 h-8 text-white/60" />
            <p className="text-xs uppercase tracking-wider text-white/70 ms-2">
              Gamification
            </p>
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setActiveTab("active")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "active"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          <Award className="w-4 h-4" />
          Active
        </button>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-indigo-600 text-white shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
        >
          <Star className="w-4 h-4" />
          Create
        </button>
        <button
          onClick={() => setActiveTab("leaderboard")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "leaderboard"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          <Trophy className="w-4 h-4" />
          Leaderboard
        </button>
      </div>

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        {renderContent()}
      </div>
      <CreateBadgeModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />

      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setEditTarget(null)}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">Edit Badge</h2>
              <button
                onClick={() => setEditTarget(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Description
                </label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Criteria
                </label>
                <input
                  type="text"
                  value={editCriteria}
                  onChange={(e) => setEditCriteria(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateBadge.isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 disabled:opacity-50"
                >
                  {updateBadge.isPending ? "Saving..." : "Update"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Badge"
        message="Are you sure you want to delete this badge?"
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deleteBadge.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Badge deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {awardBadge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setAwardBadge(null)}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                Award &ldquo;{awardBadge.name}&rdquo;
              </h2>
              <button
                onClick={() => setAwardBadge(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!awardStudentId) return;
                awardBadgeMutation.mutate(
                  {
                    badgeId: awardBadge.id,
                    student_id: awardStudentId,
                    note: awardNote || undefined,
                  },
                  {
                    onSuccess: () => {
                      toast.success("Badge awarded successfully");
                      setAwardBadge(null);
                    },
                    onError: () => toast.error("Failed to award badge"),
                  },
                );
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Student *
                </label>
                <select
                  required
                  value={awardStudentId}
                  onChange={(e) => setAwardStudentId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select a student...</option>
                  {students?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={awardNote}
                  onChange={(e) => setAwardNote(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="e.g. Outstanding performance in Math"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAwardBadge(null)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={awardBadgeMutation.isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-amber-600 rounded-xl hover:bg-amber-700 disabled:opacity-50"
                >
                  {awardBadgeMutation.isPending ? "Awarding..." : "Award Badge"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}
