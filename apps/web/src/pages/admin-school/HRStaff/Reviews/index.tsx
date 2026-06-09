import { Edit2, Plus, Star, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminTeacherOption,
  type AdminTeacherReview,
  type AdminTeacherReviewStatus,
  adminTeacherReviewStatuses,
} from "../../../../../shared/admin-hr-performance";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  useCreateTeacherReview,
  useDeleteTeacherReview,
  useTeacherReviews,
  useUpdateTeacherReview,
} from "../../../../hooks/admin-school/useAdminReviews";
import { useTeacherDirectory } from "../../../../hooks/admin-school/useStaff";

type Translation = ReturnType<typeof useTranslation>["t"];
type ReviewStatusFilter = AdminTeacherReviewStatus | "";

type ReviewFormState = {
  areasForGrowth: string;
  hoverRating: number;
  overallScore: number;
  reviewPeriod: string;
  status: AdminTeacherReviewStatus;
  strengths: string;
  teacherId: string;
};

type ReviewSavePayload = {
  areas_for_growth: string;
  overall_score: number;
  review_period: string;
  status: AdminTeacherReviewStatus;
  strengths: string;
};

type ReviewFormUpdate = <Field extends keyof ReviewFormState>(
  field: Field,
  value: ReviewFormState[Field],
) => void;

const STATUS_STYLE: Record<AdminTeacherReviewStatus, string> = {
  draft: "bg-gray-100 text-gray-500",
  submitted: "bg-blue-50 text-blue-600",
  acknowledged: "bg-green-50 text-green-600",
  final: "bg-indigo-50 text-indigo-700",
};

const STATUSES = adminTeacherReviewStatuses;

const FIELD_IDS = {
  areasForGrowth: "teacher-review-areas-for-growth",
  period: "teacher-review-period",
  status: "teacher-review-status",
  statusFilter: "teacher-review-status-filter",
  strengths: "teacher-review-strengths",
  teacher: "teacher-review-teacher",
} as const;

const EMPTY_FORM: ReviewFormState = {
  areasForGrowth: "",
  hoverRating: 0,
  overallScore: 3,
  reviewPeriod: "",
  status: "draft",
  strengths: "",
  teacherId: "",
};

function createEmptyForm(defaultTeacherId = ""): ReviewFormState {
  return {
    ...EMPTY_FORM,
    teacherId: defaultTeacherId,
  };
}

function createEditForm(review: AdminTeacherReview): ReviewFormState {
  return {
    areasForGrowth: review.areas_for_growth ?? "",
    hoverRating: 0,
    overallScore: review.overall_score ?? 3,
    reviewPeriod: review.review_period,
    status: review.status,
    strengths: review.strengths ?? "",
    teacherId: review.teacher_id,
  };
}

function isTeacherReviewStatus(value: string): value is AdminTeacherReviewStatus {
  return adminTeacherReviewStatuses.some((status) => status === value);
}

function formatReviewStatus(status: AdminTeacherReviewStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function buildSavePayload(form: ReviewFormState): ReviewSavePayload | null {
  const reviewPeriod = form.reviewPeriod.trim();

  if (!reviewPeriod) {
    return null;
  }

  return {
    areas_for_growth: form.areasForGrowth.trim(),
    overall_score: form.overallScore,
    review_period: reviewPeriod,
    status: form.status,
    strengths: form.strengths.trim(),
  };
}

function getMutationErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

function getTeacherSelectPlaceholder(
  teachersLoading: boolean,
  teachersError: boolean,
  teachers: AdminTeacherOption[],
  t: Translation,
) {
  if (teachersLoading) {
    return t("reviews.loading_teachers", "Loading teachers...");
  }

  if (teachersError) {
    return t("reviews.teachers_error", "Could not load teachers");
  }

  if (teachers.length === 0) {
    return t("reviews.no_teachers", "No teachers available");
  }

  return t("reviews.select_teacher", "Select a teacher");
}

function StarRating({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((rating) => (
        <Star
          key={rating}
          className={`w-3.5 h-3.5 ${rating <= value ? "text-amber-400 fill-amber-400" : "text-gray-200"}`}
        />
      ))}
      <span className="text-xs text-gray-500 ms-1">{value}/5</span>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex justify-center py-24">
      <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function ReviewErrorState({ children }: { children: string }) {
  return (
    <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-8 text-center text-sm text-red-600">
      {children}
    </div>
  );
}

function useReviewsData(statusFilter: ReviewStatusFilter) {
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

  return {
    isError,
    isLoading,
    reviews,
    teachers,
    teachersError,
    teachersLoading,
  };
}

function useReviewModalState(teachers: AdminTeacherOption[]) {
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminTeacherReview | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [form, setForm] = useState<ReviewFormState>(() => createEmptyForm());

  const updateForm: ReviewFormUpdate = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm(createEmptyForm(teachers[0]?.id ?? ""));
    setShowModal(true);
  };

  const openEdit = (review: AdminTeacherReview) => {
    setEditTarget(review);
    setForm(createEditForm(review));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
    setForm(createEmptyForm());
  };

  return {
    closeModal,
    deleteTarget,
    editTarget,
    form,
    isEditing: Boolean(editTarget),
    openCreate,
    openEdit,
    setDeleteTarget,
    showModal,
    updateForm,
  };
}

type ReviewMutationParams = {
  closeModal: () => void;
  createReview: ReturnType<typeof useCreateTeacherReview>;
  deleteReview: ReturnType<typeof useDeleteTeacherReview>;
  deleteTarget: string | null;
  editTarget: AdminTeacherReview | null;
  form: ReviewFormState;
  setDeleteTarget: (reviewId: string | null) => void;
  t: Translation;
  updateReview: ReturnType<typeof useUpdateTeacherReview>;
};

function useReviewMutations({
  closeModal,
  createReview,
  deleteReview,
  deleteTarget,
  editTarget,
  form,
  setDeleteTarget,
  t,
  updateReview,
}: ReviewMutationParams) {
  const handleSave = async () => {
    const payload = buildSavePayload(form);
    const selectedTeacherId = form.teacherId.trim();

    if (!((editTarget || selectedTeacherId) && payload)) {
      toast.error(t("reviews.fill_required", "Fill in all required fields"));
      return;
    }

    try {
      if (editTarget) {
        await updateReview.mutateAsync({ id: editTarget.id, ...payload });
        toast.success(t("reviews.updated", "Review updated"));
      } else {
        await createReview.mutateAsync({ teacher_id: selectedTeacherId, ...payload });
        toast.success(t("reviews.created", "Review created"));
      }
      closeModal();
    } catch (error) {
      toast.error(getMutationErrorMessage(error, t("reviews.save_error", "Could not save review")));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await deleteReview.mutateAsync(deleteTarget);
      toast.success(t("reviews.deleted", "Review deleted"));
    } catch (error) {
      toast.error(
        getMutationErrorMessage(error, t("reviews.delete_error", "Could not delete review")),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  return { handleDelete, handleSave };
}

function useReviewsController() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>("");
  const data = useReviewsData(statusFilter);
  const modal = useReviewModalState(data.teachers);
  const createReview = useCreateTeacherReview();
  const updateReview = useUpdateTeacherReview();
  const deleteReview = useDeleteTeacherReview();
  const mutations = useReviewMutations({
    closeModal: modal.closeModal,
    createReview,
    deleteReview,
    deleteTarget: modal.deleteTarget,
    editTarget: modal.editTarget,
    form: modal.form,
    setDeleteTarget: modal.setDeleteTarget,
    t,
    updateReview,
  });

  return {
    ...data,
    ...modal,
    ...mutations,
    isSaving: createReview.isPending || updateReview.isPending,
    setStatusFilter,
    statusFilter,
    t,
  };
}

type ReviewsController = ReturnType<typeof useReviewsController>;

export default function Reviews() {
  const controller = useReviewsController();

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <ReviewsHeader controller={controller} />
      <ReviewsContent controller={controller} />
      <ReviewModal controller={controller} />
      <ReviewConfirmDelete controller={controller} />
    </motion.div>
  );
}

function ReviewsHeader({ controller }: { controller: ReviewsController }) {
  const { teachers, teachersLoading } = controller;

  return (
    <div className="flex items-center justify-between mb-5">
      <div className="flex items-center gap-2">
        <Star className="w-5 h-5 text-amber-500" />
        <h2 className="font-semibold text-gray-800">
          {controller.t("reviews.title", "Teacher Reviews")}
        </h2>
      </div>
      <div className="flex items-center gap-2">
        <ReviewStatusFilter controller={controller} />
        <button
          type="button"
          onClick={controller.openCreate}
          disabled={teachersLoading || teachers.length === 0}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {controller.t("reviews.new_review", "New Review")}
        </button>
      </div>
    </div>
  );
}

function ReviewStatusFilter({ controller }: { controller: ReviewsController }) {
  const handleChange = (value: string) => {
    controller.setStatusFilter(isTeacherReviewStatus(value) ? value : "");
  };

  return (
    <select
      id={FIELD_IDS.statusFilter}
      aria-label={controller.t("reviews.all_statuses", "All Statuses")}
      value={controller.statusFilter}
      onChange={(event) => handleChange(event.target.value)}
      className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 bg-white focus:outline-none"
    >
      <option value="">{controller.t("reviews.all_statuses", "All Statuses")}</option>
      {STATUSES.map((status) => (
        <option key={status} value={status}>
          {formatReviewStatus(status)}
        </option>
      ))}
    </select>
  );
}

function ReviewsContent({ controller }: { controller: ReviewsController }) {
  if (controller.isLoading) {
    return <LoadingState />;
  }

  if (controller.isError) {
    return (
      <ReviewErrorState>
        {controller.t("reviews.load_error", "Could not load teacher reviews")}
      </ReviewErrorState>
    );
  }

  if (controller.reviews.length === 0) {
    return <ReviewsEmpty t={controller.t} />;
  }

  return <ReviewsTable controller={controller} />;
}

function ReviewsEmpty({ t }: { t: Translation }) {
  return (
    <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
      <Star className="w-10 h-10 text-gray-200" />
      <p className="text-sm">{t("reviews.no_reviews", "No reviews found")}</p>
    </div>
  );
}

function ReviewsTable({ controller }: { controller: ReviewsController }) {
  const headers = [
    controller.t("reviews.teacher", "Teacher"),
    controller.t("reviews.reviewer", "Reviewer"),
    controller.t("reviews.date", "Date"),
    controller.t("reviews.rating", "Rating"),
    controller.t("reviews.status", "Status"),
    controller.t("reviews.summary", "Summary"),
    controller.t("reviews.actions", "Actions"),
  ];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {headers.map((header) => (
              <th
                key={header}
                className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {controller.reviews.map((review) => (
            <ReviewsTableRow key={review.id} controller={controller} review={review} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReviewsTableRow({
  controller,
  review,
}: {
  controller: ReviewsController;
  review: AdminTeacherReview;
}) {
  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-800">
        {review.teacher_name || review.teacher_id}
      </td>
      <td className="px-4 py-3 text-gray-600">{review.reviewer_name || review.reviewer_id}</td>
      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{review.review_period}</td>
      <td className="px-4 py-3">
        <StarRating value={review.overall_score ?? 0} />
      </td>
      <td className="px-4 py-3">
        <ReviewStatusBadge status={review.status} />
      </td>
      <td className="px-4 py-3 text-gray-500 max-w-[200px] truncate">{review.strengths || "-"}</td>
      <td className="px-4 py-3 flex items-center gap-1">
        <button
          type="button"
          aria-label={controller.t("common.edit", "Edit")}
          onClick={() => controller.openEdit(review)}
          className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label={controller.t("common.delete", "Delete")}
          onClick={() => controller.setDeleteTarget(review.id)}
          className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </td>
    </tr>
  );
}

function ReviewStatusBadge({ status }: { status: AdminTeacherReviewStatus }) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_STYLE[status] ?? ""}`}>
      {formatReviewStatus(status)}
    </span>
  );
}

function ReviewModal({ controller }: { controller: ReviewsController }) {
  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <ReviewModalHeader controller={controller} />
        <ReviewForm controller={controller} />
        <ReviewModalFooter controller={controller} />
      </div>
    </div>
  );
}

function ReviewModalHeader({ controller }: { controller: ReviewsController }) {
  return (
    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
      <h3 className="font-semibold text-gray-800">
        {controller.isEditing
          ? controller.t("reviews.edit_review", "Edit Review")
          : controller.t("reviews.new_review", "New Review")}
      </h3>
      <button
        type="button"
        aria-label={controller.t("common.close", "Close")}
        onClick={controller.closeModal}
        className="text-gray-400 hover:text-gray-600 cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function ReviewForm({ controller }: { controller: ReviewsController }) {
  return (
    <div className="p-6 flex flex-col gap-4">
      {!controller.isEditing && <ReviewTeacherField controller={controller} />}
      <ReviewTextField
        id={FIELD_IDS.period}
        label={`${controller.t("reviews.period", "Review Period")} *`}
        onChange={(value) => controller.updateForm("reviewPeriod", value)}
        placeholder={controller.t("reviews.period_placeholder", "e.g. Spring 2024, Q1 2025")}
        value={controller.form.reviewPeriod}
      />
      <ReviewRatingField controller={controller} />
      <ReviewStatusField controller={controller} />
      <ReviewTextArea
        id={FIELD_IDS.strengths}
        label={controller.t("reviews.strengths", "Strengths")}
        onChange={(value) => controller.updateForm("strengths", value)}
        value={controller.form.strengths}
      />
      <ReviewTextArea
        id={FIELD_IDS.areasForGrowth}
        label={controller.t("reviews.areas_for_growth", "Areas for Growth")}
        onChange={(value) => controller.updateForm("areasForGrowth", value)}
        value={controller.form.areasForGrowth}
      />
    </div>
  );
}

function ReviewTeacherField({ controller }: { controller: ReviewsController }) {
  const { teachers, teachersError, teachersLoading } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.teacher} className="text-xs font-medium text-gray-500 mb-1 block">
        {controller.t("reviews.teacher", "Teacher")} *
      </label>
      <select
        id={FIELD_IDS.teacher}
        value={controller.form.teacherId}
        onChange={(event) => controller.updateForm("teacherId", event.target.value)}
        disabled={teachersLoading || teachers.length === 0}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      >
        <option value="">
          {getTeacherSelectPlaceholder(teachersLoading, teachersError, teachers, controller.t)}
        </option>
        {teachers.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>
            {teacher.name || teacher.email}
          </option>
        ))}
      </select>
    </div>
  );
}

function ReviewTextField({
  id,
  label,
  onChange,
  placeholder,
  value,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  value: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-gray-500 mb-1 block">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      />
    </div>
  );
}

function ReviewRatingField({ controller }: { controller: ReviewsController }) {
  const currentRating = controller.form.hoverRating || controller.form.overallScore;

  return (
    <fieldset>
      <legend className="text-xs font-medium text-gray-500 mb-1 block">
        {controller.t("reviews.overall_score", "Overall Score")} *
      </legend>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((rating) => (
          <button
            key={rating}
            type="button"
            aria-label={controller.t("reviews.set_rating", "Set rating {{rating}}", { rating })}
            onClick={() => controller.updateForm("overallScore", rating)}
            onMouseEnter={() => controller.updateForm("hoverRating", rating)}
            onMouseLeave={() => controller.updateForm("hoverRating", 0)}
            className="cursor-pointer"
          >
            <Star
              className={`w-6 h-6 ${rating <= currentRating ? "text-amber-400 fill-amber-400" : "text-gray-200"}`}
            />
          </button>
        ))}
        <span className="text-sm text-gray-500 ms-2">{controller.form.overallScore}/5</span>
      </div>
    </fieldset>
  );
}

function ReviewStatusField({ controller }: { controller: ReviewsController }) {
  const handleChange = (value: string) => {
    if (isTeacherReviewStatus(value)) {
      controller.updateForm("status", value);
    }
  };

  return (
    <div>
      <label htmlFor={FIELD_IDS.status} className="text-xs font-medium text-gray-500 mb-1 block">
        {controller.t("reviews.status", "Status")}
      </label>
      <select
        id={FIELD_IDS.status}
        value={controller.form.status}
        onChange={(event) => handleChange(event.target.value)}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
      >
        {STATUSES.map((status) => (
          <option key={status} value={status}>
            {formatReviewStatus(status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function ReviewTextArea({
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
      <label htmlFor={id} className="text-xs font-medium text-gray-500 mb-1 block">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={2}
        className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
      />
    </div>
  );
}

function ReviewModalFooter({ controller }: { controller: ReviewsController }) {
  return (
    <div className="flex justify-end gap-2 px-6 pb-5">
      <button
        type="button"
        onClick={controller.closeModal}
        className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="button"
        onClick={controller.handleSave}
        disabled={controller.isSaving}
        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
      >
        {controller.t("common.save", "Save")}
      </button>
    </div>
  );
}

function ReviewConfirmDelete({ controller }: { controller: ReviewsController }) {
  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={controller.t("reviews.confirm_delete", "Delete Review?")}
      message={controller.t("reviews.confirm_delete_msg", "This action cannot be undone.")}
      onConfirm={controller.handleDelete}
      onCancel={() => controller.setDeleteTarget(null)}
    />
  );
}
