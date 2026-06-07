import {
  Award,
  Edit2,
  Gift,
  AlertTriangle,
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
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useAwardBadge,
  useBadgeAwards,
  useBadgeLeaderboard,
  useBadges,
  useDeleteBadgeAward,
  useDeleteBadge,
  type Badge,
  type BadgeAward,
} from "../../../../hooks/admin-school/useBadges";
import { useStudents } from "../../../../hooks/admin-school/useStudents";
import { BadgeIconGlyph } from "./badge-icons";
import CreateBadgeModal from "./CreateBadgeModal";

type BadgeTab = "active" | "leaderboard";

export default function Badges() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<BadgeTab>("active");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Badge | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [awardBadge, setAwardBadge] = useState<Badge | null>(null);
  const [awardHistoryBadge, setAwardHistoryBadge] = useState<Badge | null>(
    null,
  );
  const [deleteAwardTarget, setDeleteAwardTarget] =
    useState<BadgeAward | null>(null);
  const [awardStudentId, setAwardStudentId] = useState("");
  const [awardNote, setAwardNote] = useState("");
  const { data: badges, isLoading, isError } = useBadges();
  const {
    data: leaderboard,
    isLoading: lbLoading,
    isError: lbError,
    refetch: refetchLeaderboard,
  } = useBadgeLeaderboard();
  const {
    data: students,
    isLoading: studentsLoading,
    isError: studentsError,
  } = useStudents();
  const deleteBadge = useDeleteBadge();
  const awardBadgeMutation = useAwardBadge();
  const deleteBadgeAward = useDeleteBadgeAward();
  const {
    data: badgeAwards = [],
    isLoading: awardsLoading,
    isError: awardsError,
    refetch: refetchAwards,
  } = useBadgeAwards(awardHistoryBadge?.id);

  const stats = useMemo(() => {
    const all = badges ?? [];
    return {
      total: all.length,
      active: all.length,
    };
  }, [badges]);
  const summaryItems = [
    {
      key: "total",
      label: t("credentials.total_badges", "Total Badges"),
      value: stats.total,
      icon: Award,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
    {
      key: "active",
      label: t("credentials.active", "Active"),
      value: stats.active,
      icon: TrendingUp,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "mode",
      label: t("credentials.gamification", "Gamification"),
      value: t("common.enabled", "Enabled"),
      icon: Star,
      iconClassName: "text-orange-600",
      iconContainerClassName: "bg-orange-50",
      surfaceClassName: "ring-orange-100",
    },
  ] as const;

  const badgeModalOpen = showModal || editTarget !== null;
  const noStudentsAvailable =
    !studentsLoading && !studentsError && (students?.length ?? 0) === 0;

  const openCreateBadge = () => {
    setEditTarget(null);
    setShowModal(true);
  };

  const openEditBadge = (badge: Badge) => {
    setShowModal(false);
    setEditTarget(badge);
  };

  const closeBadgeModal = () => {
    setShowModal(false);
    setEditTarget(null);
  };

  const renderContent = () => {
    if (activeTab === "leaderboard") {
      return (
        <>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 shrink-0">
            {t("credentials.leaderboard", "Leaderboard")}
          </h1>
          <p className="text-gray-500 mb-6 text-sm shrink-0">
            {t(
              "credentials.leaderboard_hint",
              "Students ranked by badge count",
            )}
          </p>
          {lbLoading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : lbError ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <AlertTriangle className="w-10 h-10 text-rose-500 mb-3" />
              <p className="text-sm font-semibold text-gray-900">
                {t(
                  "credentials.leaderboard_load_failed",
                  "Failed to load badge leaderboard.",
                )}
              </p>
              <button
                type="button"
                onClick={() => void refetchLeaderboard()}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
              >
                {t("common.retry", "Retry")}
              </button>
            </div>
          ) : !leaderboard || leaderboard.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <Trophy className="w-16 h-16 text-gray-200 mb-6" />
              <h2 className="text-xl font-bold text-gray-900 mb-2">
                {t("credentials.no_rankings", "No Rankings Yet")}
              </h2>
              <p className="text-gray-500 text-sm max-w-md">
                {t(
                  "credentials.no_rankings_hint",
                  "Award badges to students to see them appear on the leaderboard.",
                )}
              </p>
            </div>
          ) : (
            <div className="border border-gray-100 rounded-2xl overflow-hidden">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider w-16">
                      {t("credentials.rank", "Rank")}
                    </th>
                    <th className="px-4 py-3 text-start text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      {t("credentials.student", "Student")}
                    </th>
                    <th className="px-4 py-3 text-end text-xs font-semibold text-gray-500 uppercase tracking-wider w-32">
                      {t("credentials.badges", "Badges")}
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
            {badges?.map((badge) => (
              <div
                key={badge.id}
                className="flex flex-col items-center p-6 bg-gray-50 rounded-3xl border border-gray-100 hover:border-indigo-200 transition-all group relative"
              >
                <div className="absolute top-2 end-2 flex gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => setAwardHistoryBadge(badge)}
                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                    title={t("credentials.view_awards", "View awards")}
                    aria-label={t("credentials.view_awards", "View awards")}
                  >
                    <Trophy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAwardBadge(badge);
                      setAwardStudentId("");
                      setAwardNote("");
                    }}
                    className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                    title={t("credentials.award_to_student", "Award to student")}
                    aria-label={t(
                      "credentials.award_to_student",
                      "Award to student",
                    )}
                  >
                    <Gift className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditBadge(badge)}
                    title={t("credentials.edit_badge", "Edit Badge")}
                    aria-label={t("credentials.edit_badge", "Edit Badge")}
                    className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(badge.id)}
                    title={t("credentials.delete_badge", "Delete Badge")}
                    aria-label={t("credentials.delete_badge", "Delete Badge")}
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-sm mb-4 group-hover:scale-110 transition-transform">
                  <BadgeIconGlyph
                    icon={badge.icon}
                    className="w-10 h-10 text-yellow-500"
                  />
                </div>
                <h3 className="font-bold text-gray-900 text-center mb-1">
                  {badge.name}
                </h3>
                <p className="text-[10px] text-gray-500 text-center min-h-4">
                  {badge.description}
                </p>
                {badge.criteria && (
                  <p className="mt-2 text-[10px] font-medium text-indigo-500 text-center line-clamp-2">
                    {badge.criteria}
                  </p>
                )}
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
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveTab("active")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "active"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          <Award className="w-4 h-4" />
          {t("credentials.active", "Active")}
        </button>
        <button
          type="button"
          onClick={openCreateBadge}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-indigo-600 text-white shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
        >
          <Star className="w-4 h-4" />
          {t("common.create", "Create")}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("leaderboard")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            activeTab === "leaderboard"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
          }`}
        >
          <Trophy className="w-4 h-4" />
          {t("credentials.leaderboard", "Leaderboard")}
        </button>
      </div>

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        {renderContent()}
      </div>
      <CreateBadgeModal
        isOpen={badgeModalOpen}
        badge={editTarget}
        onClose={closeBadgeModal}
      />

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("credentials.delete_badge", "Delete Badge")}
        message={t(
          "credentials.delete_badge_message",
          "Are you sure you want to delete this badge?",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        loading={deleteBadge.isPending}
        onConfirm={() => {
          if (deleteTarget)
            deleteBadge.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("credentials.badge_deleted", "Badge deleted"));
              },
              onError: (error) =>
                toast.error(
                  error instanceof Error
                    ? error.message
                    : t(
                        "credentials.badge_delete_failed",
                        "Failed to delete badge",
                      ),
                ),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {awardHistoryBadge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={(e) =>
            e.target === e.currentTarget && setAwardHistoryBadge(null)
          }
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[88vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {t("credentials.award_history", "Award History")}
                </h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  {awardHistoryBadge.name}
                </p>
              </div>
              <button
                onClick={() => setAwardHistoryBadge(null)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              {awardsLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : awardsError ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <AlertTriangle className="w-10 h-10 text-rose-500 mb-3" />
                  <p className="text-sm font-semibold text-gray-900">
                    {t(
                      "credentials.awards_load_failed",
                      "Failed to load badge awards.",
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => void refetchAwards()}
                    className="mt-4 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
                  >
                    {t("common.retry", "Retry")}
                  </button>
                </div>
              ) : badgeAwards.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <Trophy className="w-14 h-14 text-gray-200 mb-4" />
                  <h3 className="text-base font-bold text-gray-900">
                    {t("credentials.no_awards", "No awards yet")}
                  </h3>
                  <p className="text-sm text-gray-500 max-w-md mt-2">
                    {t(
                      "credentials.no_awards_hint",
                      "Award this badge to students to build its history.",
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {badgeAwards.map((award) => (
                    <div
                      key={award.id}
                      className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-gray-50/40 p-4 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900">
                          {award.student_name}
                        </h3>
                        <p className="mt-1 text-xs text-gray-500">
                          {new Date(award.created_at).toLocaleDateString()}
                        </p>
                        {award.note && (
                          <p className="mt-2 text-sm text-gray-600">
                            {award.note}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteAwardTarget(award)}
                        disabled={deleteBadgeAward.isPending}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-100 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {t("credentials.revoke_award", "Revoke")}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteAwardTarget}
        title={t("credentials.revoke_award", "Revoke Award")}
        message={t(
          "credentials.revoke_award_message",
          "Are you sure you want to revoke this badge award?",
        )}
        confirmLabel={t("credentials.revoke_award", "Revoke")}
        variant="danger"
        loading={deleteBadgeAward.isPending}
        onConfirm={() => {
          if (deleteAwardTarget) {
            deleteBadgeAward.mutate(deleteAwardTarget.id, {
              onSuccess: () => {
                setDeleteAwardTarget(null);
                toast.success(
                  t("credentials.award_revoked", "Badge award revoked"),
                );
              },
              onError: () =>
                toast.error(
                  t(
                    "credentials.award_revoke_failed",
                    "Failed to revoke badge award",
                  ),
                ),
            });
          }
        }}
        onCancel={() => setDeleteAwardTarget(null)}
      />

      {awardBadge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setAwardBadge(null)}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {t("credentials.award_badge", "Award Badge")} &ldquo;
                {awardBadge.name}&rdquo;
              </h2>
              <button
                type="button"
                onClick={() => setAwardBadge(null)}
                aria-label={t("common.close", "Close")}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!awardStudentId) {
                  toast.error(
                    t("credentials.student_required", "Student is required"),
                  );
                  return;
                }
                awardBadgeMutation.mutate(
                  {
                    badgeId: awardBadge.id,
                    student_id: awardStudentId,
                    note: awardNote || undefined,
                  },
                  {
                    onSuccess: () => {
                      toast.success(
                        t(
                          "credentials.badge_awarded",
                          "Badge awarded successfully",
                        ),
                      );
                      setAwardBadge(null);
                    },
                    onError: () =>
                      toast.error(
                        t(
                          "credentials.badge_award_failed",
                          "Failed to award badge",
                        ),
                      ),
                  },
                );
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("credentials.student", "Student")} *
                </label>
                <select
                  required
                  value={awardStudentId}
                  onChange={(e) => setAwardStudentId(e.target.value)}
                  disabled={
                    studentsLoading || studentsError || noStudentsAvailable
                  }
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">
                    {studentsLoading
                      ? t("credentials.loading_students", "Loading students...")
                      : studentsError
                        ? t(
                            "credentials.student_list_failed",
                            "Student list could not be loaded.",
                          )
                        : noStudentsAvailable
                          ? t(
                              "credentials.no_students_available",
                              "No students available",
                            )
                          : t("credentials.select_student", "Select a student")}
                  </option>
                  {students?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {studentsError && (
                  <p className="mt-1.5 text-xs font-medium text-rose-600">
                    {t(
                      "credentials.student_list_failed",
                      "Student list could not be loaded.",
                    )}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("credentials.note_optional", "Note (optional)")}
                </label>
                <input
                  type="text"
                  value={awardNote}
                  onChange={(e) => setAwardNote(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder={t(
                    "credentials.award_note_placeholder",
                    "e.g. Outstanding performance in Math",
                  )}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAwardBadge(null)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  {t("common.cancel", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    awardBadgeMutation.isPending ||
                    studentsLoading ||
                    studentsError ||
                    noStudentsAvailable
                  }
                  className="px-4 py-2.5 text-sm font-medium text-white bg-amber-600 rounded-xl hover:bg-amber-700 disabled:opacity-50"
                >
                  {awardBadgeMutation.isPending
                    ? t("credentials.awarding_badge", "Awarding...")
                    : t("credentials.award_badge", "Award Badge")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}
