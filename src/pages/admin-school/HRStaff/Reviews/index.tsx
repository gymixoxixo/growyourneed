import { Edit2, Plus, Star, Trash2, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminTeacherReviewStatuses,
  type AdminTeacherReviewStatus,
} from "../../../../../shared/admin-hr-performance";
import ConfirmModal from "../../../../components/ConfirmModal";
import { useTeacherDirectory } from "../../../../hooks/admin-school/useStaff";
import {
  type TeacherReview,
  useCreateTeacherReview,
  useDeleteTeacherReview,
  useTeacherReviews,
  useUpdateTeacherReview,
} from "../../../../hooks/admin-school/useAdminReviews";

const STATUS_STYLE: Record<AdminTeacherReviewStatus, string> = {
  draft: "bg-gray-100 text-gray-500",
  submitted: "bg-blue-50 text-blue-600",
  acknowledged: "bg-green-50 text-green-600",
  final: "bg-indigo-50 text-indigo-700",
};

const STATUSES = adminTeacherReviewStatuses;

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`w-3.5 h-3.5 ${n <= value ? "text-amber-400 fill-amber-400" : "text-gray-200"}`}
        />
      ))}
      <span className="text-xs text-gray-500 ms-1">{value}/5</span>
    </div>
  );
}

export default function Reviews() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<AdminTeacherReviewStatus | "">("");
  const {
    data: reviews = [],
    isLoading,
    isError,
  } = useTeacherReviews(statusFilter ? { status: statusFilter } : undefined);
  const {
    data: teachers = [],
    isLoading: teachersLoading,
    isError: teachersError,
  } = useTeacherDirectory();
  const createReview = useCreateTeacherReview();
  const updateReview = useUpdateTeacherReview();
  const deleteReview = useDeleteTeacherReview();

  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<TeacherReview | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [teacherId, setTeacherId] = useState("");
  const [reviewPeriod, setReviewPeriod] = useState("");
  const [overallScore, setOverallScore] = useState(3);
  const [hoverRating, setHoverRating] = useState(0);
  const [strengths, setStrengths] = useState("");
  const [areasForGrowth, setAreasForGrowth] = useState("");
  const [status, setStatus] = useState<AdminTeacherReviewStatus>("draft");

  const openCreate = () => {
    setEditTarget(null);
    setTeacherId(teachers[0]?.id ?? "");
    setReviewPeriod("");
    setOverallScore(3);
    setStrengths("");
    setAreasForGrowth("");
    setStatus("draft");
    setShowModal(true);
  };

  const openEdit = (r: TeacherReview) => {
    setEditTarget(r);
    setTeacherId(r.teacher_id);
    setReviewPeriod(r.review_period);
    setOverallScore(r.overall_score ?? 3);
    setStrengths(r.strengths ?? "");
    setAreasForGrowth(r.areas_for_growth ?? "");
    setStatus(r.status);
    setShowModal(true);
  };

  const handleSave = async () => {
    if ((!editTarget && !teacherId) || !reviewPeriod.trim()) {
      toast.error(t("reviews.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      if (editTarget) {
        await updateReview.mutateAsync({
          id: editTarget.id,
          review_period: reviewPeriod,
          overall_score: overallScore,
          strengths: strengths.trim(),
          areas_for_growth: areasForGrowth.trim(),
          status,
        });
        toast.success(t("reviews.updated", "Review updated"));
      } else {
        await createReview.mutateAsync({
          teacher_id: teacherId.trim(),
          review_period: reviewPeriod,
          overall_score: overallScore,
          strengths: strengths.trim(),
          areas_for_growth: areasForGrowth.trim(),
          status,
        });
        toast.success(t("reviews.created", "Review created"));
      }
      setShowModal(false);
    } catch {
      toast.error(t("reviews.save_error", "Could not save review"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteReview.mutateAsync(deleteTarget);
      toast.success(t("reviews.deleted", "Review deleted"));
    } catch {
      toast.error(t("reviews.delete_error", "Could not delete review"));
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-500" />
          <h2 className="font-semibold text-gray-800">
            {t("reviews.title", "Teacher Reviews")}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as AdminTeacherReviewStatus | "")
            }
            className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none"
          >
            <option value="">
              {t("reviews.all_statuses", "All Statuses")}
            </option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <button
            onClick={openCreate}
            disabled={teachersLoading || teachers.length === 0}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("reviews.new_review", "New Review")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-8 text-center text-sm text-red-600">
          {t("reviews.load_error", "Could not load teacher reviews")}
        </div>
      ) : reviews.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <Star className="w-10 h-10 text-gray-200" />
          <p className="text-sm">
            {t("reviews.no_reviews", "No reviews found")}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("reviews.teacher", "Teacher"),
                  t("reviews.reviewer", "Reviewer"),
                  t("reviews.date", "Date"),
                  t("reviews.rating", "Rating"),
                  t("reviews.status", "Status"),
                  t("reviews.summary", "Summary"),
                  t("reviews.actions", "Actions"),
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {reviews.map((r) => (
                <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {r.teacher_name || r.teacher_id}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {r.reviewer_name || r.reviewer_id}
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {r.review_period}
                  </td>
                  <td className="px-4 py-3">
                    <StarRating value={r.overall_score ?? 0} />
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[r.status] ?? ""}`}
                    >
                      {r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 max-w-[200px] truncate">
                    {r.strengths || "-"}
                  </td>
                  <td className="px-4 py-3 flex items-center gap-1">
                    <button
                      onClick={() => openEdit(r)}
                      className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(r.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Review Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("reviews.edit_review", "Edit Review")
                  : t("reviews.new_review", "New Review")}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              {!editTarget && (
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("reviews.teacher", "Teacher")} *
                  </label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    disabled={teachersLoading || teachers.length === 0}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">
                      {teachersLoading
                        ? t("reviews.loading_teachers", "Loading teachers...")
                        : teachersError
                          ? t("reviews.teachers_error", "Could not load teachers")
                          : teachers.length === 0
                        ? t("reviews.no_teachers", "No teachers available")
                        : t("reviews.select_teacher", "Select a teacher")}
                    </option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name || teacher.email}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("reviews.period", "Review Period")} *
                </label>
                <input
                  value={reviewPeriod}
                  onChange={(e) => setReviewPeriod(e.target.value)}
                  placeholder={t(
                    "reviews.period_placeholder",
                    "e.g. Spring 2024, Q1 2025",
                  )}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("reviews.overall_score", "Overall Score")} *
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setOverallScore(n)}
                      onMouseEnter={() => setHoverRating(n)}
                      onMouseLeave={() => setHoverRating(0)}
                      className="cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${n <= (hoverRating || overallScore) ? "text-amber-400 fill-amber-400" : "text-gray-200"}`}
                      />
                    </button>
                  ))}
                  <span className="text-sm text-gray-500 ms-2">
                    {overallScore}/5
                  </span>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("reviews.status", "Status")}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as typeof status)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("reviews.strengths", "Strengths")}
                </label>
                <textarea
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("reviews.areas_for_growth", "Areas for Growth")}
                </label>
                <textarea
                  value={areasForGrowth}
                  onChange={(e) => setAreasForGrowth(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={handleSave}
                disabled={createReview.isPending || updateReview.isPending}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("reviews.confirm_delete", "Delete Review?")}
        message={t(
          "reviews.confirm_delete_msg",
          "This action cannot be undone.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
